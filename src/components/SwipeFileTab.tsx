import React, { useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  ImageIcon,
  ImagePlus,
  Maximize2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  compressImageFile,
  formatShortDate,
  sanitizeExternalUrl,
} from '../services/storage';
import type { SwipeNote } from '../types/workspace';

interface SwipeFileTabProps {
  notes: SwipeNote[];
  onAddNote: (
    text: string,
    sourceUrl: string,
    tags: string[],
    imageDataUrl?: string,
    imageName?: string
  ) => void;
  onUpdateNote: (
    id: string,
    text: string,
    sourceUrl: string,
    tags: string[],
    imageDataUrl?: string,
    imageName?: string
  ) => void;
  onDeleteNote: (id: string) => void;
}

const SUGGESTED_SWIPE_TAGS = [
  'Hero Section',
  'Menu Layout',
  'Mobile CTA',
  'Cold Outreach',
  'Typography',
];

function parseTagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  ).slice(0, 10);
}

export const SwipeFileTab: React.FC<SwipeFileTabProps> = ({
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [draftText, setDraftText] = useState('');
  const [draftSourceUrl, setDraftSourceUrl] = useState('');
  const [draftTagsInput, setDraftTagsInput] = useState('');
  const [draftImageUrl, setDraftImageUrl] = useState<string | undefined>(undefined);
  const [draftImageName, setDraftImageName] = useState<string | undefined>(undefined);
  const [isDragging, setIsDragging] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [lightboxNote, setLightboxNote] = useState<SwipeNote | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>(SUGGESTED_SWIPE_TAGS);
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (activeTag !== 'all' && !n.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        n.text.toLowerCase().includes(q) ||
        n.sourceUrl.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        (n.imageName && n.imageName.toLowerCase().includes(q))
      );
    });
  }, [notes, activeTag, searchQuery]);

  const openNewModal = () => {
    setEditingNoteId(null);
    setDraftText('');
    setDraftSourceUrl('');
    setDraftTagsInput('Hero Section');
    setDraftImageUrl(undefined);
    setDraftImageName(undefined);
    setModalError(null);
    setIsDragging(false);
    setIsModalOpen(true);
  };

  const openEditModal = (note: SwipeNote) => {
    setEditingNoteId(note.id);
    setDraftText(note.text);
    setDraftSourceUrl(note.sourceUrl || '');
    setDraftTagsInput(note.tags.join(', '));
    setDraftImageUrl(note.imageDataUrl);
    setDraftImageName(note.imageName);
    setModalError(null);
    setIsDragging(false);
    setIsModalOpen(true);
  };

  const resetModal = () => {
    setIsModalOpen(false);
    setEditingNoteId(null);
    setModalError(null);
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

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = draftText.trim();
    const cleanUrl = sanitizeExternalUrl(draftSourceUrl);
    const parsedTags = parseTagInput(draftTagsInput);

    if (!cleanText && !draftImageUrl && !cleanUrl) {
      setModalError('Add note text, a source URL, or an image before saving.');
      return;
    }

    if (editingNoteId) {
      onUpdateNote(
        editingNoteId,
        cleanText,
        cleanUrl,
        parsedTags,
        draftImageUrl,
        draftImageName
      );
    } else {
      onAddNote(cleanText, cleanUrl, parsedTags, draftImageUrl, draftImageName);
    }
    resetModal();
  };

  const toggleSuggestedTag = (tag: string) => {
    const parsed = parseTagInput(draftTagsInput);
    if (parsed.includes(tag)) {
      setDraftTagsInput(parsed.filter((t) => t !== tag).join(', '));
    } else {
      setDraftTagsInput([...parsed, tag].join(', '));
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls & Tag Filter Bar */}
      <div className="space-y-3">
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
              placeholder="Search notes, URLs, or filter tags..."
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
              onClick={openNewModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Note
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter swipe file by tag"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setActiveTag('all')}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              activeTag === 'all'
                ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                : 'bg-[#10131C] border-white/[0.08] text-[#94A3B8] hover:text-white'
            }`}
          >
            All Assets
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag === activeTag ? 'all' : tag)}
              className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                activeTag === tag
                  ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                  : 'bg-[#10131C] border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Swipe Cards Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">
            {notes.length === 0
              ? 'Your Swipe File is empty'
              : 'No swipe notes match your filters'}
          </p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Save website screenshots, reference URLs, and cold outreach hooks for client
            projects.
          </p>
          {notes.length === 0 && (
            <button
              type="button"
              onClick={openNewModal}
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
              onClick={() => openEditModal(note)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openEditModal(note);
                }
              }}
              className="group rounded-xl border border-white/[0.08] bg-[#10131C] hover:border-indigo-500/40 overflow-hidden transition-colors flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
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
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxNote(note);
                    }}
                    className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-black/75 border border-white/15 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-black"
                    aria-label="Inspect full image"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="p-5 space-y-3.5 flex-1 flex flex-col justify-between">
                <div className="space-y-2.5">
                  {note.tags.length > 0 && (
                    <div className="text-xs text-indigo-300/90 truncate">
                      {note.tags.join(' · ')}
                    </div>
                  )}

                  {note.text ? (
                    <p className="text-sm text-[#E2E8F0] leading-relaxed whitespace-pre-wrap line-clamp-5">
                      {note.text}
                    </p>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="truncate">{note.imageName || 'Visual reference'}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="font-mono shrink-0">
                    {formatShortDate(note.createdAt)}
                  </span>

                  <div className="flex items-center gap-2 min-w-0">
                    {note.sourceUrl && (
                      <a
                        href={sanitizeExternalUrl(note.sourceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs text-indigo-300 hover:text-indigo-200 truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[140px]">
                          {note.sourceUrl.replace(/^https?:\/\//i, '')}
                        </span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNote(note.id);
                      }}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0"
                      aria-label="Delete swipe note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* New / Edit Swipe Note Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="swipe-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) resetModal();
          }}
          onPaste={handlePaste}
        >
          <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="swipe-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                {editingNoteId ? 'Edit Swipe Asset' : 'New Swipe Note'}
              </h2>
              <button
                type="button"
                onClick={resetModal}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close swipe modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="swipe-note-text"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Idea, Copy Hook, or Design Notes
                </label>
                <textarea
                  id="swipe-note-text"
                  rows={4}
                  value={draftText}
                  onChange={(e) => {
                    setDraftText(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="Paste marketing copy or press Ctrl+V / Cmd+V to paste a screenshot..."
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="swipe-source-url"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  URL Source Link
                </label>
                <input
                  id="swipe-source-url"
                  type="text"
                  value={draftSourceUrl}
                  onChange={(e) => setDraftSourceUrl(e.target.value)}
                  placeholder="https://example-restaurant.com"
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="swipe-tags"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Filter Tags (comma-separated)
                </label>
                <input
                  id="swipe-tags"
                  type="text"
                  value={draftTagsInput}
                  onChange={(e) => setDraftTagsInput(e.target.value)}
                  placeholder="Hero Section, Menu Layout, Mobile CTA"
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SUGGESTED_SWIPE_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleSuggestedTag(tag)}
                      className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
                        parseTagInput(draftTagsInput).includes(tag)
                          ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                          : 'border-white/10 bg-white/[0.03] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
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
                      className="max-h-48 w-full object-contain"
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
                    className={`rounded-lg border border-dashed p-5 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-white/15 bg-[#090B10] hover:border-white/30'
                    }`}
                  >
                    <ImagePlus
                      className="w-5 h-5 text-indigo-400 mx-auto mb-1.5"
                      aria-hidden="true"
                    />
                    <p className="text-xs font-medium text-[#E2E8F0]">
                      Drop an image, click to upload, or paste screenshot
                    </p>
                  </div>
                )}
              </div>

              {modalError && (
                <p role="alert" className="text-xs text-red-400">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
                {editingNoteId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteNote(editingNoteId);
                      resetModal();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2.5">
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
                    {editingNoteId ? 'Save Changes' : 'Save to Swipe File'}
                  </button>
                </div>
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
