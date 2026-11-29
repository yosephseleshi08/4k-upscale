import {
  upscaleSourceLocally,
  type OutputFormat,
  type SharpnessPreset,
} from './localUpscaler';
import type { ImageAsset, UpscaledResult } from '../types/upscaler';

export interface UpscaleOptions {
  apiKey: string;
  faceEnhance: boolean;
  sharpness: SharpnessPreset;
  outputFormat: OutputFormat;
  simulateError?: boolean;
}

export type ProgressCallback = (statusMessage: string) => void;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

export async function readFileAsImageAsset(file: File): Promise<ImageAsset> {
  const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
  const isValidExt = /\.(png|jpe?g)$/i.test(file.name);
  if (!validTypes.includes(file.type.toLowerCase()) && !isValidExt) {
    throw new Error('Unsupported format. Please upload a PNG or JPG image.');
  }

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Image exceeds the 25 MB single-file upload limit.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image bytes.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read the selected file.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImageElement(dataUrl);

  return {
    name: file.name,
    dataUrl,
    mimeType: file.type || 'image/png',
    width: img.naturalWidth,
    height: img.naturalHeight,
    sizeBytes: file.size,
  };
}

export async function loadSampleAsImageAsset(
  src: string,
  title: string
): Promise<ImageAsset> {
  const img = await loadImageElement(src);

  // Create a crisp web-resolution source (~960px wide) so 4K upscaling shows visible detail restoration
  const targetWidth = Math.min(960, img.naturalWidth);
  const scaleRatio = targetWidth / img.naturalWidth;
  const targetHeight = Math.round(img.naturalHeight * scaleRatio);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
  const approxBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    name: `${title.toLowerCase().replace(/\s+/g, '-')}.jpg`,
    dataUrl,
    mimeType: 'image/jpeg',
    width: targetWidth,
    height: targetHeight,
    sizeBytes: approxBytes,
    isSample: true,
  };
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function runLocalGpuUpscale(
  asset: ImageAsset,
  options: UpscaleOptions,
  onProgress: ProgressCallback,
  signal?: AbortSignal
): Promise<UpscaledResult> {
  onProgress('Running 16-tap Catmull-Rom + CAS sharpening on your GPU...');
  await waitWithAbort(16, signal);

  if (options.simulateError) {
    throw new Error(
      'Simulated API error: Upstream prediction worker timed out (HTTP 504). Disable error simulation in API Settings or retry.'
    );
  }

  const img = await loadImageElement(asset.dataUrl);
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const output = await upscaleSourceLocally(img, {
    sharpness: options.sharpness,
    outputFormat: options.outputFormat,
    targetScale: 4,
    maxDimension: 3840,
  });

  return {
    url: output.objectUrl,
    width: output.width,
    height: output.height,
    mode: 'local-gpu',
    engineLabel: output.engine === 'webgl2' ? 'Local GPU (Free)' : 'Local Canvas (Free)',
    durationMs: output.durationMs,
    outputFormat: options.outputFormat,
  };
}

async function runReplicateUpscale(
  asset: ImageAsset,
  options: UpscaleOptions,
  onProgress: ProgressCallback,
  signal?: AbortSignal
): Promise<UpscaledResult> {
  const start = performance.now();
  onProgress('Uploading image to Replicate Real-ESRGAN...');

  const createRes = await fetch('/api/upscale', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-replicate-api-key': options.apiKey,
    },
    body: JSON.stringify({
      image: asset.dataUrl,
      scale: 4,
      faceEnhance: options.faceEnhance,
    }),
    signal,
  });

  const createData = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    output?: string;
    error?: string;
  };

  if (!createRes.ok) {
    throw new Error(createData.error || `Replicate request failed (HTTP ${createRes.status}).`);
  }

  let status = createData.status || 'starting';
  let outputUrl = createData.output;
  const predictionId = createData.id;

  if (!predictionId && !outputUrl) {
    throw new Error('Replicate returned an unexpected response without a prediction ID.');
  }

  const maxPollAttempts = 90;
  let attempt = 0;

  while (status !== 'succeeded' && status !== 'failed' && status !== 'canceled') {
    if (attempt >= maxPollAttempts) {
      throw new Error('Upscale timed out while waiting for Replicate GPU worker.');
    }
    attempt += 1;

    onProgress(
      status === 'starting'
        ? 'Starting Replicate GPU worker...'
        : 'Reconstructing 4K pixels with Real-ESRGAN...'
    );

    await waitWithAbort(1200, signal);

    const pollRes = await fetch(`/api/predictions/${predictionId}`, {
      headers: {
        'x-replicate-api-key': options.apiKey,
      },
      signal,
    });

    const pollData = (await pollRes.json().catch(() => ({}))) as {
      status?: string;
      output?: string;
      error?: string;
    };

    if (!pollRes.ok) {
      throw new Error(pollData.error || `Failed polling Replicate status (HTTP ${pollRes.status}).`);
    }

    status = pollData.status || status;
    outputUrl = pollData.output;

    if (status === 'failed' || status === 'canceled') {
      throw new Error(pollData.error || `Replicate prediction ${status}.`);
    }
  }

  if (!outputUrl) {
    throw new Error('Replicate completed without returning an output image URL.');
  }

  onProgress('Measuring 4K output dimensions...');

  let outWidth = asset.width * 4;
  let outHeight = asset.height * 4;
  try {
    const outImg = await loadImageElement(outputUrl);
    if (outImg.naturalWidth > 0 && outImg.naturalHeight > 0) {
      outWidth = outImg.naturalWidth;
      outHeight = outImg.naturalHeight;
    }
  } catch {
    // Keep 4x estimate if cross-origin canvas prevents dimension probing
  }

  return {
    url: outputUrl,
    width: outWidth,
    height: outHeight,
    mode: 'replicate',
    engineLabel: 'Replicate Real-ESRGAN',
    durationMs: Math.round(performance.now() - start),
    predictionId,
    outputFormat: 'image/png',
  };
}

export async function upscaleImageTo4K(
  asset: ImageAsset,
  options: UpscaleOptions,
  onProgress: ProgressCallback,
  signal?: AbortSignal
): Promise<UpscaledResult> {
  const trimmedKey = options.apiKey.trim();
  if (!trimmedKey) {
    return runLocalGpuUpscale(asset, options, onProgress, signal);
  }
  return runReplicateUpscale(asset, { ...options, apiKey: trimmedKey }, onProgress, signal);
}

export async function verifyReplicateKey(
  apiKey: string
): Promise<{ valid: boolean; username?: string; error?: string }> {
  const res = await fetch('/api/verify-key', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-replicate-api-key': apiKey.trim(),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    valid?: boolean;
    username?: string;
    error?: string;
  };

  if (!res.ok || !data.valid) {
    return {
      valid: false,
      error: data.error || 'Could not verify Replicate API key.',
    };
  }

  return { valid: true, username: data.username };
}
