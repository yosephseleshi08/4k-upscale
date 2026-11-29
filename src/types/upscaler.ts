import type { OutputFormat, SharpnessPreset } from '../services/localUpscaler';

export type WorkspaceTab = 'single' | 'batch';

export type ViewMode = 'side-by-side' | 'split';

export type UpscalePhase = 'idle' | 'uploading' | 'processing' | 'succeeded' | 'failed';

export interface ImageAsset {
  name: string;
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  isSample?: boolean;
}

export interface UpscaledResult {
  url: string;
  width: number;
  height: number;
  mode: 'replicate' | 'local-gpu';
  engineLabel: string;
  durationMs: number;
  predictionId?: string;
  outputFormat: OutputFormat;
}

export interface SamplePreset {
  id: string;
  title: string;
  category: string;
  src: string;
}

export type BatchItemStatus = 'queued' | 'processing' | 'done' | 'error';

export interface BatchQueueItem {
  id: string;
  file: File;
  name: string;
  inputSizeBytes: number;
  inputWidth?: number;
  inputHeight?: number;
  outputWidth?: number;
  outputHeight?: number;
  outputSizeBytes?: number;
  outputBlob?: Blob;
  savedToDisk?: boolean;
  durationMs?: number;
  status: BatchItemStatus;
  error?: string;
}

export interface BatchSettings {
  sharpness: SharpnessPreset;
  outputFormat: OutputFormat;
  targetScale: 2 | 4;
}
