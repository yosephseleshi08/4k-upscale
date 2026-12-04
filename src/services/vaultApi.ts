import type {
  AuthStatus,
  DiaryImageRef,
  VaultData,
} from '../types/vault';
import { decryptBytesWithDek, encryptBytesWithDek } from './diaryCrypto';

export type VaultCollectionName =
  | 'checklists'
  | 'questions'
  | 'diaryEntries'
  | 'diaryKeyMeta'
  | 'images'
  | 'thoughts';

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return parsed as T;
}

export function getAuthStatus(): Promise<AuthStatus> {
  return apiRequest<AuthStatus>('/api/auth/status');
}

export function setupVaultPassword(
  password: string
): Promise<{ ok: boolean; authenticated: boolean }> {
  return apiRequest('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function loginVault(
  password: string
): Promise<{ ok: boolean; authenticated: boolean }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function logoutVault(): Promise<{ ok: boolean }> {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
  });
}

export function changeVaultPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean }> {
  return apiRequest('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function fetchVaultData(): Promise<VaultData> {
  return apiRequest<VaultData>('/api/vault/data');
}

export function saveVaultCollection<K extends VaultCollectionName>(
  name: K,
  value: VaultData[K]
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/vault/collection/${name}`, {
    method: 'PUT',
    body: JSON.stringify({ value }),
  });
}

async function fileToOptimizedDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  // Keep GIF/AVIF or files under 3.5MB untouched so animation/original quality stays crisp
  if (file.type === 'image/gif' || file.size <= 3.5 * 1024 * 1024) {
    return rawDataUrl;
  }

  // Downscale very large photos (>3.5MB) smoothly client-side
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 2200;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outMime =
        file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(outMime, 0.88));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function uploadStandardImage(file: File): Promise<{
  id: string;
  mimeType: string;
  mediaUrl: string;
  fileName: string;
}> {
  const dataUrl = await fileToOptimizedDataUrl(file);
  const res = await apiRequest<{
    ok: boolean;
    id: string;
    mimeType: string;
    mediaUrl: string;
  }>('/api/vault/media', {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name || 'image.jpg',
      dataUrl,
    }),
  });
  return {
    id: res.id,
    mimeType: res.mimeType,
    mediaUrl: res.mediaUrl,
    fileName: file.name || 'image.jpg',
  };
}

export function deleteStandardImage(id: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/vault/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function uploadEncryptedDiaryImage(
  dek: CryptoKey,
  file: File
): Promise<DiaryImageRef> {
  const buffer = await file.arrayBuffer();
  const plainBytes = new Uint8Array(buffer);
  const { iv, cipherBase64 } = await encryptBytesWithDek(dek, plainBytes);
  const res = await apiRequest<{ ok: boolean; id: string }>(
    '/api/vault/diary-media',
    {
      method: 'POST',
      body: JSON.stringify({ cipherBase64 }),
    }
  );
  return {
    id: res.id,
    name: file.name || 'diary-image.jpg',
    mimeType: file.type || 'image/jpeg',
    iv,
  };
}

export async function loadDecryptedDiaryImageUrl(
  dek: CryptoKey,
  ref: DiaryImageRef
): Promise<string> {
  const res = await apiRequest<{
    ok: boolean;
    id: string;
    cipherBase64: string;
  }>(`/api/vault/diary-media/${encodeURIComponent(ref.id)}`);
  const plainBytes = await decryptBytesWithDek(dek, ref.iv, res.cipherBase64);
  const copy = new Uint8Array(plainBytes.byteLength);
  copy.set(plainBytes);
  const blob = new Blob([copy.buffer], {
    type: ref.mimeType || 'image/jpeg',
  });
  return URL.createObjectURL(blob);
}

export function deleteEncryptedDiaryImage(id: string): Promise<{ ok: boolean }> {
  return apiRequest(`/api/vault/diary-media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDiaryDateLabel(yyyyMmDd: string): {
  weekday: string;
  monthDay: string;
  year: string;
  full: string;
} {
  const [yStr, mStr, dStr] = yyyyMmDd.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) {
    return {
      weekday: '',
      monthDay: yyyyMmDd,
      year: '',
      full: yyyyMmDd,
    };
  }
  const dt = new Date(y, m - 1, d);
  return {
    weekday: dt.toLocaleDateString(undefined, { weekday: 'short' }),
    monthDay: dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    }),
    year: String(y),
    full: dt.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}

export function formatShortTimestamp(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function exportVaultJsonBackup(data: VaultData): void {
  const payload = {
    app: 'My Vault',
    exportedAt: new Date().toISOString(),
    note: 'Diary entries remain encrypted with AES-256-GCM inside diaryEntries alongside diaryKeyMeta.',
    data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `my-vault-backup-${getTodayLocalDate()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
