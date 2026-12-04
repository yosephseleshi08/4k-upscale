import type { DiaryKeyMetadata, EncryptedBlobPayload } from '../types/vault';

const PBKDF2_ITERATIONS = 310_000;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

function formatRecoveryKey(rawBytes: Uint8Array): string {
  const hex = Array.from(rawBytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  const groups = hex.match(/.{1,8}/g) || [hex];
  return `MVK-${groups.join('-')}`;
}

function normalizeRecoveryInput(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}

async function deriveKek(secret: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function wrapDekWithSecret(
  rawDekBytes: Uint8Array,
  secret: string
): Promise<{ salt: string; iv: string; wrapped: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kek = await deriveKek(secret, salt);
  const wrappedBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(rawDekBytes)
  );
  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrapped: bytesToBase64(new Uint8Array(wrappedBuf)),
  };
}

async function unwrapDekBytes(
  secret: string,
  saltB64: string,
  ivB64: string,
  wrappedB64: string
): Promise<Uint8Array> {
  const salt = base64ToBytes(saltB64);
  const iv = base64ToBytes(ivB64);
  const wrapped = base64ToBytes(wrappedB64);
  const kek = await deriveKek(secret, salt);
  const rawBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(wrapped)
  );
  return new Uint8Array(rawBuf);
}

async function importDek(rawDekBytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    toArrayBuffer(rawDekBytes),
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function createDiaryEncryptionSetup(passphrase: string): Promise<{
  keyMeta: DiaryKeyMetadata;
  dek: CryptoKey;
  recoveryKey: string;
}> {
  const rawDekBytes = crypto.getRandomValues(new Uint8Array(32));
  const recoveryRaw = crypto.getRandomValues(new Uint8Array(24));
  const recoveryKey = formatRecoveryKey(recoveryRaw);

  const primaryWrap = await wrapDekWithSecret(rawDekBytes, passphrase);
  const recoveryWrap = await wrapDekWithSecret(
    rawDekBytes,
    normalizeRecoveryInput(recoveryKey)
  );
  const dek = await importDek(rawDekBytes);

  const keyMeta: DiaryKeyMetadata = {
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    salt: primaryWrap.salt,
    wrapIv: primaryWrap.iv,
    wrappedDek: primaryWrap.wrapped,
    recoverySalt: recoveryWrap.salt,
    recoveryWrapIv: recoveryWrap.iv,
    recoveryWrappedDek: recoveryWrap.wrapped,
    createdAt: Date.now(),
  };

  return { keyMeta, dek, recoveryKey };
}

export async function unlockDiaryWithPassphrase(
  passphrase: string,
  keyMeta: DiaryKeyMetadata
): Promise<CryptoKey> {
  try {
    const rawDek = await unwrapDekBytes(
      passphrase,
      keyMeta.salt,
      keyMeta.wrapIv,
      keyMeta.wrappedDek
    );
    return importDek(rawDek);
  } catch {
    throw new Error('Incorrect diary passphrase.');
  }
}

export async function recoverDiaryWithKey(
  recoveryKeyInput: string,
  newPassphrase: string,
  existingMeta: DiaryKeyMetadata
): Promise<{ updatedMeta: DiaryKeyMetadata; dek: CryptoKey }> {
  let rawDek: Uint8Array;
  try {
    rawDek = await unwrapDekBytes(
      normalizeRecoveryInput(recoveryKeyInput),
      existingMeta.recoverySalt,
      existingMeta.recoveryWrapIv,
      existingMeta.recoveryWrappedDek
    );
  } catch {
    throw new Error('Invalid recovery key. Please verify all characters and dashes.');
  }

  const rewrapped = await wrapDekWithSecret(rawDek, newPassphrase);
  const dek = await importDek(rawDek);

  return {
    dek,
    updatedMeta: {
      ...existingMeta,
      salt: rewrapped.salt,
      wrapIv: rewrapped.iv,
      wrappedDek: rewrapped.wrapped,
    },
  };
}

export async function changeDiaryPassphrase(
  currentPassphrase: string,
  newPassphrase: string,
  existingMeta: DiaryKeyMetadata
): Promise<{ updatedMeta: DiaryKeyMetadata; dek: CryptoKey }> {
  const dek = await unlockDiaryWithPassphrase(currentPassphrase, existingMeta);
  const rawBuf = await crypto.subtle.exportKey('raw', dek);
  const rewrapped = await wrapDekWithSecret(new Uint8Array(rawBuf), newPassphrase);
  return {
    dek,
    updatedMeta: {
      ...existingMeta,
      salt: rewrapped.salt,
      wrapIv: rewrapped.iv,
      wrappedDek: rewrapped.wrapped,
    },
  };
}

export async function encryptJsonWithDek(
  dek: CryptoKey,
  data: unknown
): Promise<EncryptedBlobPayload> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainBytes = textEncoder.encode(JSON.stringify(data));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    toArrayBuffer(plainBytes)
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptJsonWithDek<T>(
  dek: CryptoKey,
  payload: EncryptedBlobPayload
): Promise<T> {
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    toArrayBuffer(ciphertext)
  );
  return JSON.parse(textDecoder.decode(plainBuf)) as T;
}

export async function encryptBytesWithDek(
  dek: CryptoKey,
  plainBytes: Uint8Array
): Promise<{ iv: string; cipherBase64: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    toArrayBuffer(plainBytes)
  );
  return {
    iv: bytesToBase64(iv),
    cipherBase64: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptBytesWithDek(
  dek: CryptoKey,
  ivB64: string,
  cipherBase64: string
): Promise<Uint8Array> {
  const iv = base64ToBytes(ivB64);
  const cipherBytes = base64ToBytes(cipherBase64);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    dek,
    toArrayBuffer(cipherBytes)
  );
  return new Uint8Array(plainBuf);
}
