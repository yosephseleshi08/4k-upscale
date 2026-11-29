import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderInput,
  FolderOutput,
  Loader2,
  Pause,
  Play,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { sendEvidenceToCrm } from '../services/crmService';
import {
  upscaleSourceLocally,
  type OutputFormat,
  type SharpnessPreset,
} from '../services/localUpscaler';
import { formatBytes } from '../services/upscaleService';
import type { BatchItemStatus, BatchQueueItem } from '../types/upscaler';
import { LeadIdModal } from './LeadIdModal';

interface DirectoryHandleLike {
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
  name?: string;
}

const PAGE_SIZE = 50;
const ZIP_CHUNK_SIZE = 100;

function isSupportedImageFile(file: File): boolean {
  const validMime = ['image/png', 'image/jpeg', 'image/jpg'];
  if (validMime.includes(file.type.toLowerCase())) return true;
  return /\.(png|jpe?g)$/i.test(file.name);
}

function makeUniqueOutputName(
  originalName: string,
  format: OutputFormat,
  usedNames: Set<string>
): string {
  const ext = format === 'image/png' ? 'png' : 'jpg';
  const base = originalName.replace(/\.(png|jpe?g)$/i, '');
  let candidate = `${base}-4k.${ext}`;
  let counter = 2;
  while (usedNames.has(candidate)) {
    candidate = `${base}-4k-${counter}.${ext}`;
    counter += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

interface BatchWorkspaceProps {
  crmBaseUrl: string;
  crmSecretToken: string;
  onOpenSettings: () => void;
}

export const BatchWorkspace: React.FC<BatchWorkspaceProps> = ({
  crmBaseUrl,
  crmSecretToken,
  onOpenSettings,
}) => {
  const [items, setItems] = useState<BatchQueueItem[]>([]);
  const [sharpness, setSharpness] = useState<SharpnessPreset>('crisp');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('image/jpeg');
  const [targetScale, setTargetScale] = useState<2 | 4>(4);

  const [isRunning, setIsRunning] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [crmTargetItem, setCrmTargetItem] = useState<BatchQueueItem | null>(null);
  const [sendingItemId, setSendingItemId] = useState<string | null>(null);
  const [crmModalError, setCrmModalError] = useState<string | null>(null);
  const [crmToast, setCrmToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | BatchItemStatus>('all');
  const [page, setPage] = useState(1);

  const [dirHandle, setDirHandle] = useState<DirectoryHandleLike | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const stopRequestedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const itemsRef = useRef<BatchQueueItem[]>(items);
  itemsRef.current = items;

  const settingsRef = useRef({ sharpness, outputFormat, targetScale, dirHandle });
  settingsRef.current = { sharpness, outputFormat, targetScale, dirHandle };

  useEffect(() => {
    // Set webkitdirectory attribute imperatively for clean TypeScript compatibility
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', '');
      folderInputRef.current.setAttribute('directory', '');
    }
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setCrmToast({ type, message });
    toastTimerRef.current = window.setTimeout(() => {
      setCrmToast(null);
    }, 5500);
  };

  const handleOpenCrmPrompt = (item: BatchQueueItem) => {
    setCrmModalError(null);
    setCrmTargetItem(item);
  };

  const handleSendToCrmSubmit = async (leadId: string) => {
    if (!crmTargetItem?.outputBlob) return;
    setCrmModalError(null);
    setSendingItemId(crmTargetItem.id);

    try {
      await sendEvidenceToCrm({
        crmBaseUrl,
        crmSecretToken,
        leadId,
        blob: crmTargetItem.outputBlob,
        filename: crmTargetItem.name,
      });

      setCrmTargetItem(null);
      showToast('success', `Evidence sent to Lead ${leadId} successfully.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to send evidence to CRM.';
      setCrmModalError(msg);
      showToast('error', msg);
    } finally {
      setSendingItemId(null);
    }
  };

  const stats = useMemo(() => {
    let queued = 0;
    let processing = 0;
    let done = 0;
    let error = 0;
    let downloadable = 0;
    for (const item of items) {
      if (item.status === 'queued') queued += 1;
      else if (item.status === 'processing') processing += 1;
      else if (item.status === 'done') {
        done += 1;
        if (item.outputBlob) downloadable += 1;
      } else if (item.status === 'error') error += 1;
    }
    return { total: items.length, queued, processing, done, error, downloadable };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  const enqueueFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;

    const accepted: BatchQueueItem[] = [];
    let skipped = 0;

    for (let i = 0; i < arr.length; i++) {
      const file = arr[i];
      if (!isSupportedImageFile(file)) {
        skipped += 1;
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        inputSizeBytes: file.size,
        status: 'queued',
      });
    }

    if (accepted.length > 0) {
      setItems((prev) => [...prev, ...accepted]);
      setErrorBanner(null);
    }

    if (skipped > 0) {
      setNotice(
        `Added ${accepted.length} image${accepted.length === 1 ? '' : 's'}. Skipped ${skipped} unsupported file${skipped === 1 ? '' : 's'} (only PNG/JPG supported).`
      );
    } else if (accepted.length > 0) {
      setNotice(`Queued ${accepted.length} image${accepted.length === 1 ? '' : 's'} for free local GPU processing.`);
    } else {
      setErrorBanner('No PNG or JPG images were found in the selection.');
    }
  };

  const handleChooseOutputFolder = async () => {
    setErrorBanner(null);
    const picker = (window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: string }) => Promise<DirectoryHandleLike>;
    }).showDirectoryPicker;

    if (!picker) {
      setErrorBanner(
        'Direct folder writing is not supported in this browser. Process the queue and use Download ZIP instead.'
      );
      return;
    }

    try {
      const handle = await picker({ mode: 'readwrite' });
      setDirHandle(handle);
      setNotice(
        `Direct disk output enabled (${handle.name || 'Selected Folder'}). Completed 4K images will stream straight to disk without using browser RAM.`
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setErrorBanner(
        'Direct folder access was blocked by browser or iframe permissions. You can still process all images and export via ZIP.'
      );
    }
  };

  const runQueue = async () => {
    if (isRunning) return;
    stopRequestedRef.current = false;
    setIsRunning(true);
    setErrorBanner(null);

    const usedNames = new Set<string>();

    while (!stopRequestedRef.current) {
      const nextItem = itemsRef.current.find((item) => item.status === 'queued');
      if (!nextItem) break;

      const currentSettings = settingsRef.current;

      setItems((prev) =>
        prev.map((it) => (it.id === nextItem.id ? { ...it, status: 'processing', error: undefined } : it))
      );

      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(nextItem.file);
        const inWidth = bitmap.width;
        const inHeight = bitmap.height;

        const output = await upscaleSourceLocally(bitmap, {
          sharpness: currentSettings.sharpness,
          outputFormat: currentSettings.outputFormat,
          targetScale: currentSettings.targetScale,
          maxDimension: 3840,
        });

        // Revoke immediate preview URL because batch stores the Blob or writes straight to disk
        URL.revokeObjectURL(output.objectUrl);

        let savedToDisk = false;
        let storedBlob: Blob | undefined = output.blob;

        if (currentSettings.dirHandle) {
          const outName = makeUniqueOutputName(
            nextItem.name,
            currentSettings.outputFormat,
            usedNames
          );
          const fileHandle = await currentSettings.dirHandle.getFileHandle(outName, {
            create: true,
          });
          const writable = await fileHandle.createWritable();
          await writable.write(output.blob);
          await writable.close();
          savedToDisk = true;
          storedBlob = undefined; // Free RAM immediately for 1,000+ image batches
        }

        setItems((prev) =>
          prev.map((it) =>
            it.id === nextItem.id
              ? {
                  ...it,
                  status: 'done',
                  inputWidth: inWidth,
                  inputHeight: inHeight,
                  outputWidth: output.width,
                  outputHeight: output.height,
                  outputSizeBytes: output.blob.size,
                  outputBlob: storedBlob,
                  savedToDisk,
                  durationMs: output.durationMs,
                }
              : it
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process image.';
        setItems((prev) =>
          prev.map((it) =>
            it.id === nextItem.id ? { ...it, status: 'error', error: msg } : it
          )
        );
      } finally {
        if (bitmap) {
          bitmap.close();
        }
      }

      // Yield briefly to keep UI interactive across large 1,000+ batches
      await new Promise((r) => window.setTimeout(r, 8));
    }

    setIsRunning(false);
  };

  const handlePause = () => {
    stopRequestedRef.current = true;
  };

  const handleClearQueue = () => {
    if (isRunning) return;
    setItems([]);
    setNotice(null);
    setErrorBanner(null);
    setPage(1);
  };

  const handleDownloadSingleItem = (item: BatchQueueItem) => {
    if (!item.outputBlob) return;
    const ext = item.outputBlob.type === 'image/png' ? 'png' : 'jpg';
    const base = item.name.replace(/\.(png|jpe?g)$/i, '');
    const url = URL.createObjectURL(item.outputBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${base}-4k.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadZip = async () => {
    const completed = items.filter((it) => it.status === 'done' && it.outputBlob);
    if (completed.length === 0 || isZipping) return;

    setIsZipping(true);
    setErrorBanner(null);

    try {
      const totalChunks = Math.ceil(completed.length / ZIP_CHUNK_SIZE);
      const usedNames = new Set<string>();

      for (let chunkIdx = 0; chunkIdx < totalChunks; chunkIdx++) {
        const slice = completed.slice(
          chunkIdx * ZIP_CHUNK_SIZE,
          (chunkIdx + 1) * ZIP_CHUNK_SIZE
        );
        const zip = new JSZip();

        slice.forEach((item, idx) => {
          if (!item.outputBlob) return;
          const format: OutputFormat =
            item.outputBlob.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const filename = makeUniqueOutputName(item.name, format, usedNames);
          zip.file(filename, item.outputBlob);
          setZipProgress(
            totalChunks > 1
              ? `Packaging archive ${chunkIdx + 1}/${totalChunks} (${idx + 1}/${slice.length})...`
              : `Packaging ${idx + 1} / ${slice.length} images...`
          );
        });

        const archiveBlob = await zip.generateAsync({
          type: 'blob',
          compression: 'STORE', // Images are already compressed; STORE is 10x faster and uses minimal RAM
        });

        const url = URL.createObjectURL(archiveBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download =
          totalChunks > 1
            ? `pixelboost-4k-part-${chunkIdx + 1}.zip`
            : `pixelboost-4k-batch.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);

        if (totalChunks > 1) {
          await new Promise((r) => window.setTimeout(r, 350));
        }
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Failed to create ZIP archive.'
      );
    } finally {
      setIsZipping(false);
      setZipProgress('');
    }
  };

  const progressPercent =
    stats.total > 0 ? Math.round(((stats.done + stats.error) / stats.total) * 100) : 0;

  return (
    <section aria-label="Unlimited free batch upscaler" className="space-y-6">
      {/* Batch Configuration & Drop Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#11141B] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-base font-semibold text-[#F4F6FA] tracking-tight">
              Unlimited Batch Queue (Runs Locally on Your GPU)
            </h2>
            <p className="text-xs text-[#94A0B8] leading-relaxed">
              Process 10, 100, or 1,000+ PNG and JPG images with zero API keys, zero
              credits, and zero rate limits. Select JPG output for fast multi-hundred
              image exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,.png,.jpg,.jpeg"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/12 bg-[#181C26] hover:bg-[#222836] text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
              Add Images
            </button>

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-white/12 bg-[#181C26] hover:bg-[#222836] text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0"
            >
              <FolderInput className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
              Select Folder
            </button>

            <button
              type="button"
              onClick={handleChooseOutputFolder}
              disabled={isRunning}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 ${
                dirHandle
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/12 bg-[#0A0C10] hover:border-white/25 text-[#CBD5E1]'
              }`}
            >
              <FolderOutput className="w-3.5 h-3.5" aria-hidden="true" />
              {dirHandle
                ? `Auto-Save: ${dirHandle.name || 'Folder'}`
                : 'Auto-Save to Folder'}
            </button>
          </div>
        </div>

        {/* Settings Row */}
        <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A0B8]">Target:</span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#0A0C10] border border-white/[0.08]">
                {([4, 2] as const).map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setTargetScale(scale)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      targetScale === scale
                        ? 'bg-[#1C2230] text-white'
                        : 'text-[#94A0B8] hover:text-white'
                    }`}
                  >
                    {scale === 4 ? '4K (3840px)' : '2x Scale'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A0B8]">Format:</span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#0A0C10] border border-white/[0.08]">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setOutputFormat('image/jpeg')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    outputFormat === 'image/jpeg'
                      ? 'bg-[#1C2230] text-white'
                      : 'text-[#94A0B8] hover:text-white'
                  }`}
                >
                  JPG (Fast)
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setOutputFormat('image/png')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    outputFormat === 'image/png'
                      ? 'bg-[#1C2230] text-white'
                      : 'text-[#94A0B8] hover:text-white'
                  }`}
                >
                  PNG
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#94A0B8]">Detail:</span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#0A0C10] border border-white/[0.08]">
                {(['natural', 'crisp', 'ultra'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setSharpness(preset)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      sharpness === preset
                        ? 'bg-[#1C2230] text-white'
                        : 'text-[#94A0B8] hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isRunning ? (
              <button
                type="button"
                onClick={runQueue}
                disabled={stats.queued === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {stats.done > 0 && stats.queued > 0
                  ? `Resume (${stats.queued} left)`
                  : `Upscale Batch (${stats.queued})`}
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 transition-colors whitespace-nowrap shrink-0"
              >
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause Batch
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={stats.downloadable === 0 || isZipping}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                stats.downloadable > 0 && !isZipping
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-white/10 bg-white/[0.03] text-[#647087] cursor-not-allowed'
              }`}
            >
              {isZipping ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  {zipProgress || 'Creating ZIP...'}
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                  Download ZIP ({stats.downloadable})
                </>
              )}
            </button>

            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearQueue}
                disabled={isRunning}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#94A0B8] hover:text-white rounded-lg hover:bg-white/[0.05] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-500/25 bg-blue-500/10 px-4 py-3 text-xs text-blue-100">
          {notice}
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Batch Dropzone (when empty) or Queue Table (when populated) */}
      {items.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            if (e.dataTransfer.files) enqueueFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-2xl border border-dashed transition-colors px-6 py-16 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isDragging
              ? 'border-blue-500 bg-blue-500/[0.07]'
              : 'border-white/15 bg-[#11141B] hover:border-white/30'
          }`}
        >
          <p className="text-base font-medium text-[#F4F6FA] mb-1.5">
            Drop dozens or hundreds of PNG / JPG images here
          </p>
          <p className="text-xs text-[#94A0B8] max-w-md mx-auto leading-relaxed">
            Runs locally in your browser using WebGL2 GPU shaders — 100% free for 1,000+
            images with no API token required.
          </p>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) enqueueFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border bg-[#11141B] overflow-hidden transition-colors ${
            isDragging ? 'border-blue-500' : 'border-white/[0.08]'
          }`}
        >
          {/* Progress Header */}
          <div className="px-4 py-3 border-b border-white/[0.08] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#CBD5E1]">
                <span>
                  {stats.done} / {stats.total} completed
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#94A0B8]">{progressPercent}%</span>
                {stats.error > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-400">{stats.error} failed</span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0A0C10] border border-white/[0.08]">
                {(
                  [
                    { key: 'all', label: `All (${stats.total})` },
                    { key: 'queued', label: `Queued (${stats.queued})` },
                    { key: 'done', label: `Done (${stats.done})` },
                    { key: 'error', label: `Errors (${stats.error})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === tab.key
                        ? 'bg-[#1C2230] text-white'
                        : 'text-[#94A0B8] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[#0A0C10] overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-[width] duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Queue Data Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-[#7D89A3]">
                  <th className="py-2.5 px-4">Filename</th>
                  <th className="py-2.5 px-4 text-right">Input</th>
                  <th className="py-2.5 px-4 text-right">4K Output</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {visibleItems.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-medium text-[#F4F6FA] max-w-[260px] truncate">
                      {item.name}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#94A0B8] whitespace-nowrap">
                      {item.inputWidth && item.inputHeight
                        ? `${item.inputWidth}×${item.inputHeight} · ${formatBytes(item.inputSizeBytes)}`
                        : formatBytes(item.inputSizeBytes)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#CBD5E1] whitespace-nowrap">
                      {item.outputWidth && item.outputHeight
                        ? `${item.outputWidth}×${item.outputHeight}${
                            item.outputSizeBytes
                              ? ` · ${formatBytes(item.outputSizeBytes)}`
                              : ''
                          }`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {item.status === 'queued' && (
                        <span className="text-[#7D89A3]">Queued</span>
                      )}
                      {item.status === 'processing' && (
                        <span className="inline-flex items-center gap-1.5 text-blue-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Processing
                        </span>
                      )}
                      {item.status === 'done' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-400 font-mono">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.savedToDisk
                            ? `Saved (${item.durationMs}ms)`
                            : `Ready (${item.durationMs}ms)`}
                        </span>
                      )}
                      {item.status === 'error' && (
                        <span
                          className="inline-flex items-center gap-1.5 text-red-400"
                          title={item.error}
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          {item.error || 'Error'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {item.outputBlob ? (
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadSingleItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[#F4F6FA] transition-colors"
                          >
                            <Download className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={sendingItemId === item.id}
                            onClick={() => handleOpenCrmPrompt(item)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white font-medium disabled:opacity-60 transition-colors"
                          >
                            {sendingItemId === item.id ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Sending...
                              </>
                            ) : (
                              <>
                                <Send className="w-3 h-3" />
                                Send to CRM
                              </>
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[#5B6478]">
                          {item.savedToDisk ? 'On Disk' : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer for 1000+ Item Batches */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#94A0B8]">
              <span className="font-mono">
                Page {safePage} of {totalPages} ({filteredItems.length} items)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded border border-white/10 hover:bg-white/[0.06] disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded border border-white/10 hover:bg-white/[0.06] disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <LeadIdModal
        isOpen={Boolean(crmTargetItem)}
        filename={crmTargetItem?.name || ''}
        hasCrmBaseUrl={crmBaseUrl.trim().length > 0}
        isSending={Boolean(sendingItemId)}
        errorMessage={crmModalError}
        onClose={() => {
          if (!sendingItemId) setCrmTargetItem(null);
        }}
        onSubmit={handleSendToCrmSubmit}
        onOpenSettings={onOpenSettings}
      />

      {/* Toast Notification */}
      {crmToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-2xl flex items-center gap-3 text-xs font-medium ${
            crmToast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
              : 'bg-red-950/95 border-red-500/40 text-red-100'
          }`}
        >
          {crmToast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="leading-snug">{crmToast.message}</span>
          <button
            type="button"
            onClick={() => setCrmToast(null)}
            className="p-1 rounded hover:bg-white/10 text-current/70 hover:text-current shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
