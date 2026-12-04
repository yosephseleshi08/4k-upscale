import React, { useEffect, useState } from 'react';
import {
  Plus,
  Lightbulb,
  ImagePlus,
  Pencil,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import type { ThoughtItem } from '../types/vault';
import {
  deleteStandardImage,
  formatShortTimestamp,
  uploadStandardImage,
} from '../services/vaultApi';

interface ThoughtsSectionProps {
  thoughts: ThoughtItem[];
  onSaveThoughts: (next: ThoughtItem[]) => Promise<void>;
  focusedThoughtId?: string | null;
}

export const ThoughtsSection: React.FC<ThoughtsSectionProps> = ({
  thoughts,
  onSaveThoughts,
  focusedThoughtId,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const [existingImage, setExistingImage] = useState<{
    id: string;
    url: string;
    name: string;
  } | null>(null);
  const [newImageFile, setNewImageFile] = useState<{
    file: File;
    previewUrl: string;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!focusedThoughtId) return;
    const el = document.getElementById(`thought-card-${focusedThoughtId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedThoughtId]);

  const resetEditor = () => {
    if (newImageFile) URL.revokeObjectURL(newImageFile.previewUrl);
    setEditorOpen(false);
    setEditingId(null);
    setTitle('');
    setContent('');
    setExistingImage(null);
    setNewImageFile(null);
    setError(null);
  };

  const openNewEditor = () => {
    resetEditor();
    setEditorOpen(true);
  };

  const openEditThought = (item: ThoughtItem) => {
    if (newImageFile) URL.revokeObjectURL(newImageFile.previewUrl);
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setExistingImage(
      item.imageId && item.imageUrl
        ? {
            id: item.imageId,
            url: item.imageUrl,
            name: item.imageName || 'image',
          }
        : null
    );
    setNewImageFile(null);
    setError(null);
    setEditorOpen(true);
  };

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (newImageFile) URL.revokeObjectURL(newImageFile.previewUrl);
    setExistingImage(null);
    setNewImageFile({
      file,
      previewUrl: URL.createObjectURL(file),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!content.trim() && !title.trim() && !existingImage && !newImageFile) {
      setError('Write a thought or attach an image before saving.');
      return;
    }

    setSaving(true);
    try {
      let imageId = existingImage?.id;
      let imageUrl = existingImage?.url;
      let imageName = existingImage?.name;

      if (newImageFile) {
        const uploaded = await uploadStandardImage(newImageFile.file);
        imageId = uploaded.id;
        imageUrl = uploaded.mediaUrl;
        imageName = uploaded.fileName;
      }

      const now = Date.now();
      let next: ThoughtItem[];

      if (editingId) {
        const prevItem = thoughts.find((t) => t.id === editingId);
        if (prevItem?.imageId && prevItem.imageId !== imageId) {
          await deleteStandardImage(prevItem.imageId).catch(() => undefined);
        }

        next = thoughts.map((t) =>
          t.id === editingId
            ? {
                ...t,
                title: title.trim(),
                content: content.trim(),
                imageId,
                imageUrl,
                imageName,
                updatedAt: now,
              }
            : t
        );
      } else {
        const created: ThoughtItem = {
          id: `th_${crypto.randomUUID()}`,
          title: title.trim(),
          content: content.trim(),
          imageId,
          imageUrl,
          imageName,
          createdAt: now,
          updatedAt: now,
        };
        next = [created, ...thoughts];
      }

      await onSaveThoughts(next);
      resetEditor();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to save thought.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteThought = async (item: ThoughtItem) => {
    if (item.imageId) {
      await deleteStandardImage(item.imageId).catch(() => undefined);
    }
    const next = thoughts.filter((t) => t.id !== item.id);
    await onSaveThoughts(next);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Thoughts
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Capture fleeting ideas, notes, and personal reflections anytime.
          </p>
        </div>

        {!editorOpen && (
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Thought</span>
          </button>
        )}
      </div>

      {editorOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Thought' : 'New Thought'}
            </h2>
            <button
              type="button"
              onClick={resetEditor}
              aria-label="Close thought editor"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="w-full px-3.5 py-2.5 rounded-lg text-sm font-medium bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
          />

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            autoFocus
            placeholder="Write your thought or idea..."
            className="w-full px-3.5 py-3 rounded-lg text-sm leading-relaxed bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600 resize-y"
          />

          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4" />
              <span>Attach Image (optional)</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleSelectImage}
                className="hidden"
              />
            </label>

            {(newImageFile || existingImage) && (
              <div className="relative w-48 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <img
                  src={newImageFile ? newImageFile.previewUrl : existingImage?.url}
                  alt="Thought attachment"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newImageFile) URL.revokeObjectURL(newImageFile.previewUrl);
                    setNewImageFile(null);
                    setExistingImage(null);
                  }}
                  aria-label="Remove attached image"
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/75 text-white hover:bg-rose-600 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={resetEditor}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save'}</span>
            </button>
          </div>
        </form>
      )}

      {thoughts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#131720]/60 p-12 text-center">
          <Lightbulb className="w-9 h-9 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
          <h2 className="text-base font-medium text-slate-900 dark:text-slate-100 mb-1">
            No thoughts saved yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Capture an idea, quote, or reminder whenever inspiration strikes.
          </p>
          {!editorOpen && (
            <button
              type="button"
              onClick={openNewEditor}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Thought</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {thoughts.map((item) => {
            const isHighlighted = focusedThoughtId === item.id;
            return (
              <article
                key={item.id}
                id={`thought-card-${item.id}`}
                className={`rounded-xl bg-white dark:bg-[#131720] border p-5 shadow-xs flex flex-col justify-between gap-4 transition-colors ${
                  isHighlighted
                    ? 'border-slate-500 dark:border-slate-400'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {item.title && (
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 break-words">
                          {item.title}
                        </h3>
                      )}
                      <p className="text-xs text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                        {formatShortTimestamp(item.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditThought(item)}
                        aria-label="Edit thought"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="Delete thought"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {confirmDeleteId === item.id && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60">
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                        Delete this thought?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteThought(item)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium bg-rose-600 text-white hover:bg-rose-700"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {item.content && (
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">
                      {item.content}
                    </p>
                  )}

                  {item.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(item.imageUrl || null)}
                      className="block w-full max-h-60 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0D12]"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title || item.imageName || 'Thought image'}
                        className="w-full max-h-60 object-cover"
                      />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
            className="fixed top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Thought image"
            className="max-w-full max-h-[88vh] rounded-lg shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
