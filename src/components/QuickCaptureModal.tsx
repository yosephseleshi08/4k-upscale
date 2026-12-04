import React, { useState } from 'react';
import { X, Zap } from 'lucide-react';
import type { KanbanCategory, KanbanPriority } from '../types/workspace';

export type QuickCaptureDestination = 'swipe' | 'kanban' | 'checklist' | 'templates';

interface QuickCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCaptureSwipe: (text: string, sourceUrl: string, tags: string[]) => void;
  onCaptureKanban: (
    title: string,
    notes: string,
    priority: KanbanPriority,
    category: KanbanCategory
  ) => void;
  onCaptureChecklist: (title: string, description: string, tags: string[]) => void;
  onCaptureTemplate: (title: string, content: string) => void;
}

export const QuickCaptureModal: React.FC<QuickCaptureModalProps> = ({
  isOpen,
  onClose,
  onCaptureSwipe,
  onCaptureKanban,
  onCaptureChecklist,
  onCaptureTemplate,
}) => {
  const [destination, setDestination] = useState<QuickCaptureDestination>('swipe');
  const [primaryInput, setPrimaryInput] = useState('');
  const [secondaryInput, setSecondaryInput] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [priority, setPriority] = useState<KanbanPriority>('medium');
  const [category, setCategory] = useState<KanbanCategory>('client_work');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetFields = () => {
    setPrimaryInput('');
    setSecondaryInput('');
    setSourceUrl('');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrimary = primaryInput.trim();
    const cleanSecondary = secondaryInput.trim();

    if (!cleanPrimary && destination !== 'swipe') {
      setError('Enter a title or thought before saving.');
      return;
    }

    if (destination === 'swipe') {
      if (!cleanPrimary && !sourceUrl.trim()) {
        setError('Enter a quick note or reference URL.');
        return;
      }
      onCaptureSwipe(cleanPrimary || sourceUrl.trim(), sourceUrl.trim(), ['Quick Capture']);
    } else if (destination === 'kanban') {
      onCaptureKanban(cleanPrimary, cleanSecondary, priority, category);
    } else if (destination === 'checklist') {
      onCaptureChecklist(cleanPrimary, cleanSecondary, ['Quick Capture']);
    } else if (destination === 'templates') {
      onCaptureTemplate(cleanPrimary, cleanSecondary || cleanPrimary);
    }

    resetFields();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-capture-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-indigo-500/35 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-indigo-400" aria-hidden="true" />
            <h2
              id="quick-capture-title"
              className="font-display text-base font-semibold text-[#F1F5F9]"
            >
              Quick Capture
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
            aria-label="Close quick capture"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Destination Picker */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#CBD5E1]">
              Save straight to
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#090B10] border border-white/[0.08]">
              {(
                [
                  { id: 'swipe', label: 'Swipe File' },
                  { id: 'kanban', label: 'Kanban Task' },
                  { id: 'checklist', label: 'Checklist Gap' },
                  { id: 'templates', label: 'Template' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDestination(opt.id);
                    setError(null);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    destination === opt.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {destination === 'swipe' ? (
            <>
              <div>
                <label
                  htmlFor="qc-swipe-text"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Idea or Thought
                </label>
                <textarea
                  id="qc-swipe-text"
                  rows={3}
                  value={primaryInput}
                  onChange={(e) => {
                    setPrimaryInput(e.target.value);
                    setError(null);
                  }}
                  placeholder="Capture a headline hook, restaurant site idea, or layout pattern..."
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>
              <div>
                <label
                  htmlFor="qc-swipe-url"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Reference URL (Optional)
                </label>
                <input
                  id="qc-swipe-url"
                  type="text"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm font-mono text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label
                  htmlFor="qc-title"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  {destination === 'kanban'
                    ? 'Task Title'
                    : destination === 'checklist'
                    ? 'Research Question'
                    : 'Template Title'}
                </label>
                <input
                  id="qc-title"
                  type="text"
                  value={primaryInput}
                  onChange={(e) => {
                    setPrimaryInput(e.target.value);
                    setError(null);
                  }}
                  placeholder={
                    destination === 'kanban'
                      ? 'e.g., Send mockup to Osteria Bella'
                      : destination === 'checklist'
                      ? 'e.g., Should we include menu photo shoots?'
                      : 'e.g., Quick Loom Follow-Up'
                  }
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              {destination === 'kanban' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="qc-priority"
                      className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                    >
                      Priority
                    </label>
                    <select
                      id="qc-priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as KanbanPriority)}
                      className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                    >
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="qc-category"
                      className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                    >
                      Category
                    </label>
                    <select
                      id="qc-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as KanbanCategory)}
                      className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                    >
                      <option value="client_work">Client Work</option>
                      <option value="internal_agency">Internal Agency</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="qc-notes"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  {destination === 'templates' ? 'Snippet Copy' : 'Notes (Optional)'}
                </label>
                <textarea
                  id="qc-notes"
                  rows={3}
                  value={secondaryInput}
                  onChange={(e) => setSecondaryInput(e.target.value)}
                  placeholder={
                    destination === 'templates'
                      ? 'Paste script text...'
                      : 'Extra context...'
                  }
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>
            </>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 rounded-lg"
            >
              Save Instantly
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
