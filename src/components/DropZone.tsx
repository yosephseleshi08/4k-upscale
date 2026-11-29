import React, { useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Upload } from 'lucide-react';
import type { SamplePreset } from '../types/upscaler';

interface DropZoneProps {
  onFileSelected: (file: File) => void;
  onSampleSelected: (preset: SamplePreset) => void;
  samples: SamplePreset[];
  errorMessage: string | null;
  loadingSampleId: string | null;
}

export const DropZone: React.FC<DropZoneProps> = ({
  onFileSelected,
  onSampleSelected,
  samples,
  errorMessage,
  loadingSampleId,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <section aria-label="Upload image" className="space-y-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        aria-label="Drop a PNG or JPG image here, or press Enter to browse files"
        className={`group relative rounded-2xl border border-dashed transition-colors duration-150 cursor-pointer px-6 py-16 md:py-20 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          isDragging
            ? 'border-blue-500 bg-blue-500/[0.07]'
            : 'border-white/15 bg-[#11141B] hover:border-white/30 hover:bg-[#141821]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,.png,.jpg,.jpeg"
          onChange={handleInputChange}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
        />

        <div className="mx-auto max-w-md flex flex-col items-center">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center border transition-colors mb-5 ${
              isDragging
                ? 'bg-blue-500/15 border-blue-500/40 text-blue-400'
                : 'bg-[#181C26] border-white/10 text-[#CBD5E1] group-hover:text-white group-hover:border-white/20'
            }`}
          >
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>

          <h2 className="text-lg font-semibold text-[#F4F6FA] tracking-tight mb-2">
            {isDragging ? 'Release to load image' : 'Drop a PNG or JPG image to upscale'}
          </h2>
          <p className="text-sm text-[#94A0B8] mb-6 leading-relaxed">
            Drag and drop your file anywhere inside this frame, or browse from your device.
          </p>

          <span className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-blue-600 text-white group-hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0">
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            Select Image File
          </span>

          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-[#7D89A3]">
            <span>PNG, JPG, JPEG</span>
            <span aria-hidden="true">·</span>
            <span>Up to 12 MB</span>
            <span aria-hidden="true">·</span>
            <span>4K Output</span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div id="sample-gallery" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium text-[#E2E8F0]">
            Or test with a studio sample
          </h3>
          <span className="text-xs text-[#7D89A3]">
            Loaded at 960 px width to preview 4K detail restoration
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {samples.map((sample) => {
            const isLoading = loadingSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                disabled={Boolean(loadingSampleId)}
                onClick={() => onSampleSelected(sample)}
                className="group text-left rounded-xl border border-white/[0.08] bg-[#11141B] hover:border-white/25 hover:bg-[#161A24] overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-60"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0C10] relative">
                  <img
                    src={sample.src}
                    alt={sample.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  {isLoading && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-xs font-medium text-white">
                      Loading sample...
                    </div>
                  )}
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#F4F6FA] truncate">
                    {sample.title}
                  </span>
                  <span className="text-xs text-[#7D89A3] whitespace-nowrap shrink-0">
                    {sample.category}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
