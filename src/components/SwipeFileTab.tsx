import React, { useMemo, useRef, useState } from 'react';
import {
  ImageIcon,
  ImagePlus,
  Maximize2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { compressImageFile, formatShortDate } from '../services/storage';
import type { SwipeNote } from '../types/workspace';

interface SwipeFileTabProps {
  notes: SwipeNote[];
  onAddNote: (text: string, imageDataUrl?: string, imageName?: string) => void;
  onDeleteNote: (id: string) => void;
}

export const SwipeFileTab: React.FC<SwipeFileTabProps> = ({
  notes,
  onAddNote,
  onDeleteNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [draftText, setDraftText] = useState('');
  const [draftImageUrl, setDraftImageUrl] = useState<string | undefined>(undefined);
  const [draftImageName, setDraftImageName] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [lightboxNote, setLightboxNote] = useState<SwipeNote | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.text.toLowerCase().includes(q) ||
        (n.imageName && n.imageName.toLowerCase().includes(q))
    );
  }, [notes, searchQuery]);

  const resetModal = () => {
    setDraftText('');
    setDraftImageUrl(undefined);
    setDraftImageName(undefined);
    setModalError(null);
    setIsDragging(false);
    setIsModalOpen(false);
  };

  const handleImageFile = async (file: File) => {
    setModalError(null);
    try {
      const compressed = await compressImageFile(file);
      setDraftImageUrl(compressed);
      setDraftImageName(file.name);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : 'Unable to process uploaded image.'
      );
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          await handleImageFile(file);
          break;
        }
      }
    }
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = draftText.trim();
    if (!cleanText && !draftImageUrl) {
      setModalError('Paste some text or upload an image before saving.');
      return;
    }

    onAddNote(cleanText, draftImageUrl, draftImageName);
    resetModal();
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm min-w-[240px]">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search marketing hooks or notes..."
            aria-label="Search swipe file notes"
            className="w-full rounded-lg bg-[#10131C] border border-white/[0.08] pl-9 pr-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline text-xs font-mono text-[#94A3B8]">
            {notes.length} {notes.length === 1 ? 'asset' : 'assets'} saved
          </span>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Note
          </button>
        </div>
      </div>

      {/* Swipe Cards Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">
            {notes.length === 0
              ? 'Your Swipe File is empty'
              : 'No swipe notes match your search'}
          </p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Save website screenshots, hero inspiration, or high-converting cold DM hooks
            to reference during client sprints.
          </p>
          {notes.length === 0 && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              New Note
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="group rounded-xl border border-white/[0.08] bg-[#10131C] hover:border-white/20 overflow-hidden transition-colors flex flex-col"
            >
              {note.imageDataUrl && (
                <div className="relative aspect-[16/10] w-full bg-[#090B10] border-b border-white/[0.08] overflow-hidden">
                  <img
                    src={note.imageDataUrl}
                    alt={note.imageName || 'Swipe file visual asset'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxNote(note)}
                    className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/70 border border-white/15 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black/90"
                    aria-label="Inspect full image"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                {note.text ? (
                  <p className="text-sm text-[#E2E8F0] leading-relaxed whitespace-pre-wrap">
                    {note.text}
                  </p>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="truncate">{note.imageName || 'Visual reference'}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="font-mono">
                    {formatShortDate(note.createdAt)}
                    {note.imageDataUrl ? ' · Image' : ' · Copy'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    aria-label="Delete swipe note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* New Note Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-note-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) resetModal();
          }}
          onPaste={handlePaste}
        >
          <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="new-note-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                New Swipe Note
              </h2>
              <button
                type="button"
                onClick={resetModal}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close new note modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNote} className="p-6 space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="swipe-note-text"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Idea, Copy Hook, or Reference Notes
                </label>
                <textarea
                  id="swipe-note-text"
                  rows={4}
                  value={draftText}
                  onChange={(e) => {
                    setDraftText(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="Paste marketing copy, website URL notes, or press Ctrl+V / Cmd+V to paste a screenshot..."
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-y"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#CBD5E1]">
                  Screenshot or Visual Asset (Optional)
                </span>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageFile(file);
                    e.target.value = '';
                  }}
                />

                {draftImageUrl ? (
                  <div className="relative rounded-lg border border-white/12 bg-[#090B10] overflow-hidden">
                    <img
                      src={draftImageUrl}
                      alt={draftImageName || 'Uploaded preview'}
                      className="max-h-52 w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDraftImageUrl(undefined);
                        setDraftImageName(undefined);
                      }}
                      className="absolute top-2 right-2 px-2.5 py-1 rounded bg-black/80 border border-white/15 text-xs text-white hover:bg-black"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) handleImageFile(file);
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
                    className={`rounded-lg border border-dashed p-6 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-white/15 bg-[#090B10] hover:border-white/30'
                    }`}
                  >
                    <ImagePlus
                      className="w-5 h-5 text-indigo-400 mx-auto mb-2"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-medium text-[#E2E8F0]">
                      Drop an image, click to upload, or paste screenshot
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">PNG, JPG, WebP</p>
                  </div>
                )}
              </div>

              {modalError && (
                <p role="alert" className="text-xs text-red-400">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={resetModal}
                  className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 rounded-lg whitespace-nowrap shrink-0"
                >
                  Save to Swipe File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxNote?.imageDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxNote(null)}
        >
          <div
            className="max-w-4xl w-full rounded-xl bg-[#10131C] border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <span className="text-xs font-mono text-[#94A3B8] truncate">
                {lightboxNote.imageName || 'Swipe Asset'}
              </span>
              <button
                type="button"
                onClick={() => setLightboxNote(null)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close image preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#090B10] p-4 flex items-center justify-center max-h-[75vh]">
              <img
                src={lightboxNote.imageDataUrl}
                alt={lightboxNote.imageName || 'Swipe file preview'}
                className="max-h-[68vh] w-auto object-contain rounded"
              />
            </div>
            {lightboxNote.text && (
              <div className="px-5 py-4 border-t border-white/[0.08] text-sm text-[#E2E8F0]">
                {lightboxNote.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
