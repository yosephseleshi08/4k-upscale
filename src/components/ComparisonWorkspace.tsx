import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Columns2,
  Download,
  ImageOff,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { OutputFormat, SharpnessPreset } from '../services/localUpscaler';
import { formatBytes } from '../services/upscaleService';
import type {
  ImageAsset,
  UpscalePhase,
  UpscaledResult,
  ViewMode,
} from '../types/upscaler';

interface ComparisonWorkspaceProps {
  sourceAsset: ImageAsset;
  upscaledResult: UpscaledResult | null;
  phase: UpscalePhase;
  progressMessage: string;
  errorMessage: string | null;
  hasApiKey: boolean;
  faceEnhance: boolean;
  sharpness: SharpnessPreset;
  outputFormat: OutputFormat;
  onChangeSharpness: (preset: SharpnessPreset) => void;
  onChangeOutputFormat: (format: OutputFormat) => void;
  onToggleFaceEnhance: () => void;
  onUpscale: () => void;
  onCancelUpscale: () => void;
  onResetAsset: () => void;
  onReplaceFile: (file: File) => void;
  onOpenSettings: () => void;
}

export const ComparisonWorkspace: React.FC<ComparisonWorkspaceProps> = ({
  sourceAsset,
  upscaledResult,
  phase,
  progressMessage,
  errorMessage,
  hasApiKey,
  faceEnhance,
  sharpness,
  outputFormat,
  onChangeSharpness,
  onChangeOutputFormat,
  onToggleFaceEnhance,
  onUpscale,
  onCancelUpscale,
  onResetAsset,
  onReplaceFile,
  onOpenSettings,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('side-by-side');
  const [zoomActual, setZoomActual] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const draggingSliderRef = useRef(false);

  const isBusy = phase === 'uploading' || phase === 'processing';

  useEffect(() => {
    setImgLoadFailed(false);
  }, [upscaledResult?.url]);

  useEffect(() => {
    if (!isBusy) {
      return;
    }
    const startedAt = Date.now();
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds((Date.now() - startedAt) / 1000);
    }, 100);
    return () => window.clearInterval(interval);
  }, [isBusy]);

  const updateSplitFromPointer = (clientX: number) => {
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(2, Math.min(98, raw));
    setSplitPercent(clamped);
  };

  const handleDownload = () => {
    if (!upscaledResult?.url) return;

    const baseName = sourceAsset.name.replace(/\.(png|jpe?g)$/i, '');
    const ext = upscaledResult.outputFormat === 'image/jpeg' ? 'jpg' : 'png';
    const downloadName = `${baseName}-4k-pixelboost.${ext}`;

    if (upscaledResult.url.startsWith('data:') || upscaledResult.url.startsWith('blob:')) {
      const link = document.createElement('a');
      link.href = upscaledResult.url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const proxyUrl = `/api/download?url=${encodeURIComponent(
      upscaledResult.url
    )}&filename=${encodeURIComponent(downloadName)}`;
    const link = document.createElement('a');
    link.href = proxyUrl;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const target4KWidth = Math.min(3840, sourceAsset.width * 4);
  const target4KHeight = Math.round(
    (target4KWidth / sourceAsset.width) * sourceAsset.height
  );

  return (
    <section id="comparison" aria-label="Image upscale workspace" className="space-y-6">
      {/* Studio Action & Control Toolbar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#11141B] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onUpscale}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Upscaling...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Upscale to 4K
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!upscaledResult || isBusy}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              upscaledResult && !isBusy
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-white/10 bg-white/[0.03] text-[#647087] cursor-not-allowed'
            }`}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download 4K Image
          </button>

          {isBusy && (
            <button
              type="button"
              onClick={onCancelUpscale}
              className="px-3.5 py-2.5 text-xs font-medium text-[#CBD5E1] hover:text-white bg-white/[0.05] hover:bg-white/[0.1] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* View Mode Segmented Control */}
          <div
            role="group"
            aria-label="Comparison view mode"
            className="inline-flex items-center p-1 rounded-lg bg-[#0A0C10] border border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => setViewMode('side-by-side')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'side-by-side'
                  ? 'bg-[#1C2230] text-white'
                  : 'text-[#94A0B8] hover:text-white'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
              Side-by-Side
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              disabled={!upscaledResult}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:pointer-events-none ${
                viewMode === 'split'
                  ? 'bg-[#1C2230] text-white'
                  : 'text-[#94A0B8] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Split Slider
            </button>
          </div>

          {/* 1:1 Pixel Inspection Toggle */}
          <button
            type="button"
            onClick={() => setZoomActual((prev) => !prev)}
            disabled={viewMode === 'split'}
            aria-pressed={zoomActual}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:pointer-events-none ${
              zoomActual
                ? 'border-blue-500/40 bg-blue-500/15 text-blue-200'
                : 'border-white/10 bg-[#0A0C10] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            {zoomActual ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {zoomActual ? 'Fit Canvas' : '1:1 Detail'}
          </button>

          {/* Local GPU Controls or Replicate Face Enhance */}
          {!hasApiKey ? (
            <>
              <div
                role="group"
                aria-label="Sharpness preset"
                className="inline-flex items-center p-1 rounded-lg bg-[#0A0C10] border border-white/[0.08]"
              >
                {(['natural', 'crisp', 'ultra'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onChangeSharpness(preset)}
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

              <div
                role="group"
                aria-label="Output format"
                className="inline-flex items-center p-1 rounded-lg bg-[#0A0C10] border border-white/[0.08]"
              >
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onChangeOutputFormat('image/png')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    outputFormat === 'image/png'
                      ? 'bg-[#1C2230] text-white'
                      : 'text-[#94A0B8] hover:text-white'
                  }`}
                >
                  PNG
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onChangeOutputFormat('image/jpeg')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    outputFormat === 'image/jpeg'
                      ? 'bg-[#1C2230] text-white'
                      : 'text-[#94A0B8] hover:text-white'
                  }`}
                >
                  JPG
                </button>
              </div>
            </>
          ) : (
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-[#0A0C10] text-xs text-[#CBD5E1] cursor-pointer select-none whitespace-nowrap shrink-0 hover:border-white/20 transition-colors">
              <input
                type="checkbox"
                checked={faceEnhance}
                onChange={onToggleFaceEnhance}
                disabled={isBusy}
                className="h-3.5 w-3.5 rounded border-white/25 bg-[#11141B] text-blue-600 focus:ring-blue-500"
              />
              Face Enhance
            </label>
          )}

          {/* Replace Image */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,.png,.jpg,.jpeg"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onReplaceFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-[#E2E8F0] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            New Image
          </button>

          <button
            type="button"
            onClick={onResetAsset}
            disabled={isBusy}
            className="px-3 py-2 text-xs font-medium text-[#94A0B8] hover:text-white rounded-lg hover:bg-white/[0.05] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Explicit Error Alert Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle
              className="w-5 h-5 text-red-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-red-100">Upscale Request Failed</p>
              <p className="text-xs text-red-200/90 leading-relaxed">{errorMessage}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              API Settings
            </button>
            <button
              type="button"
              onClick={onUpscale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-500/25 hover:bg-red-500/35 text-red-100 border border-red-400/30 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Preview Area: Side-by-Side (Default) or Split Slider */}
      {viewMode === 'side-by-side' || !upscaledResult ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Original Image Panel */}
          <div className="rounded-xl border border-white/[0.08] bg-[#11141B] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-[#F4F6FA]">Original Image</span>
              <div className="flex items-center gap-2 text-xs font-mono text-[#94A0B8] whitespace-nowrap shrink-0">
                <span>
                  {sourceAsset.width} × {sourceAsset.height} px
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(sourceAsset.sizeBytes)}</span>
              </div>
            </div>

            <div
              className={`relative flex-1 min-h-[340px] max-h-[560px] checkerboard-dark flex items-center justify-center ${
                zoomActual ? 'overflow-auto items-start justify-start p-2' : 'overflow-hidden p-4'
              }`}
            >
              <img
                src={sourceAsset.dataUrl}
                alt={`Original uploaded file ${sourceAsset.name}`}
                referrerPolicy="no-referrer"
                className={
                  zoomActual
                    ? 'max-w-none rounded'
                    : 'max-w-full max-h-[500px] w-auto h-auto object-contain rounded'
                }
              />
            </div>
          </div>

          {/* Upscaled 4K Image Panel */}
          <div className="rounded-xl border border-white/[0.08] bg-[#11141B] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-[#F4F6FA]">Upscaled 4K Output</span>
              <div className="flex items-center gap-2 text-xs font-mono text-[#94A0B8] whitespace-nowrap shrink-0">
                {upscaledResult ? (
                  <>
                    <span className="text-emerald-400">
                      {upscaledResult.width} × {upscaledResult.height} px
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{upscaledResult.engineLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {upscaledResult.durationMs < 1000
                        ? `${upscaledResult.durationMs}ms`
                        : `${(upscaledResult.durationMs / 1000).toFixed(1)}s`}
                    </span>
                  </>
                ) : (
                  <span>
                    Target {target4KWidth} × {target4KHeight} px
                  </span>
                )}
              </div>
            </div>

            <div
              className={`relative flex-1 min-h-[340px] max-h-[560px] checkerboard-dark flex items-center justify-center ${
                zoomActual && upscaledResult
                  ? 'overflow-auto items-start justify-start p-2'
                  : 'overflow-hidden p-4'
              }`}
            >
              {isBusy ? (
                <div className="flex flex-col items-center justify-center text-center max-w-xs px-4 py-12">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center mb-4">
                    <Loader2
                      className="w-5 h-5 text-blue-400 animate-spin"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm font-medium text-[#F4F6FA] mb-1">
                    {progressMessage || 'Processing 4K upscale...'}
                  </p>
                  <p className="text-xs font-mono text-[#94A0B8]">
                    Elapsed {elapsedSeconds.toFixed(1)}s ·{' '}
                    {hasApiKey ? 'Replicate GPU' : 'Local WebGL2 GPU'}
                  </p>
                </div>
              ) : upscaledResult ? (
                imgLoadFailed ? (
                  <div className="flex flex-col items-center justify-center text-center px-6 py-12 text-[#94A0B8]">
                    <ImageOff className="w-8 h-8 mb-3 text-[#647087]" aria-hidden="true" />
                    <p className="text-sm font-medium text-[#E2E8F0] mb-1">
                      Preview failed to load
                    </p>
                    <p className="text-xs">
                      You can still download the generated 4K image using the button above.
                    </p>
                  </div>
                ) : (
                  <img
                    src={upscaledResult.url}
                    alt={`Upscaled 4K version of ${sourceAsset.name}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgLoadFailed(true)}
                    className={
                      zoomActual
                        ? 'max-w-none rounded'
                        : 'max-w-full max-h-[500px] w-auto h-auto object-contain rounded'
                    }
                  />
                )
              ) : (
                <div className="flex flex-col items-center justify-center text-center max-w-xs px-4 py-12">
                  <p className="text-sm font-medium text-[#E2E8F0] mb-1.5">
                    Ready for 4K Reconstruction
                  </p>
                  <p className="text-xs text-[#7D89A3] leading-relaxed mb-5">
                    {hasApiKey
                      ? 'Click Upscale to 4K to process this image with Replicate Real-ESRGAN.'
                      : 'Free Local GPU mode active — zero API key or credits needed. Click Upscale to 4K to enhance instantly.'}
                  </p>
                  <button
                    type="button"
                    onClick={onUpscale}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[#F4F6FA] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                    Upscale to 4K
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Interactive Split Comparison Slider */
        <div className="rounded-xl border border-white/[0.08] bg-[#11141B] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#F4F6FA]">
              Split Inspection · Drag divider to compare
            </span>
            <div className="flex items-center gap-2 text-xs font-mono text-[#94A0B8]">
              <span>
                Original {sourceAsset.width} × {sourceAsset.height}
              </span>
              <span aria-hidden="true">/</span>
              <span className="text-emerald-400">
                4K {upscaledResult.width} × {upscaledResult.height}
              </span>
            </div>
          </div>

          <div
            ref={splitContainerRef}
            onPointerDown={(e) => {
              draggingSliderRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSplitFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingSliderRef.current) return;
              updateSplitFromPointer(e.clientX);
            }}
            onPointerUp={() => {
              draggingSliderRef.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                setSplitPercent((p) => Math.max(2, p - 3));
              } else if (e.key === 'ArrowRight') {
                setSplitPercent((p) => Math.min(98, p + 3));
              }
            }}
            tabIndex={0}
            role="slider"
            aria-label="Before and after split comparison slider"
            aria-valuemin={2}
            aria-valuemax={98}
            aria-valuenow={Math.round(splitPercent)}
            className="relative h-[480px] w-full checkerboard-dark select-none cursor-ew-resize overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {/* Bottom layer: 4K Upscaled */}
            <img
              src={upscaledResult.url}
              alt="4K Upscaled output"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none p-4"
            />

            {/* Top clipped layer: Original */}
            <div
              className="absolute inset-0 overflow-hidden pointer-events-none"
              style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
            >
              <img
                src={sourceAsset.dataUrl}
                alt="Original input"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain p-4"
              />
            </div>

            {/* Labels */}
            <div className="absolute top-3 left-4 pointer-events-none bg-black/75 border border-white/10 px-2.5 py-1 rounded text-xs font-medium text-[#F4F6FA]">
              Original
            </div>
            <div className="absolute top-3 right-4 pointer-events-none bg-black/75 border border-white/10 px-2.5 py-1 rounded text-xs font-medium text-emerald-300">
              4K Upscaled
            </div>

            {/* Vertical Divider Handle */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-blue-500 pointer-events-none"
              style={{ left: `${splitPercent}%` }}
            >
              <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-blue-600 border-2 border-white shadow-lg flex items-center justify-center">
                <SlidersHorizontal className="w-3.5 h-3.5 text-white" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
