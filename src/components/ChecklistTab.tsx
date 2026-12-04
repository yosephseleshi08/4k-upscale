import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate } from '../services/storage';
import type { ChecklistItem } from '../types/workspace';

interface ChecklistTabProps {
  items: ChecklistItem[];
  onAddItem: (
    title: string,
    description: string,
    tags: string[],
    finalDecision: string
  ) => void;
  onToggleItem: (id: string) => void;
  onUpdateItem: (
    id: string,
    title: string,
    description: string,
    tags: string[],
    finalDecision: string
  ) => void;
  onDeleteItem: (id: string) => void;
}

type ChecklistFilter = 'all' | 'open' | 'completed';

const SUGGESTED_TAGS = ['Positioning', 'Pricing', 'Legal', 'Tech Stack', 'ICP'];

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

export const ChecklistTab: React.FC<ChecklistTabProps> = ({
  items,
  onAddItem,
  onToggleItem,
  onUpdateItem,
  onDeleteItem,
}) => {
  const [filter, setFilter] = useState<ChecklistFilter>('all');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newTagsInput, setNewTagsInput] = useState('Positioning');
  const [newDecision, setNewDecision] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTagsInput, setEditTagsInput] = useState('');
  const [editDecision, setEditDecision] = useState('');

  const allTags = useMemo(() => {
    const set = new Set<string>(SUGGESTED_TAGS);
    items.forEach((it) => it.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [items]);

  const completedCount = useMemo(
    () => items.filter((item) => item.completed).length,
    [items]
  );
  const totalCount = items.length;
  const completionPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'open' && item.completed) return false;
      if (filter === 'completed' && !item.completed) return false;
      if (activeTag !== 'all' && !item.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.finalDecision.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, filter, activeTag, searchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) {
      setFormError('Enter a research question or checklist title.');
      return;
    }
    onAddItem(
      cleanTitle,
      newDescription.trim(),
      parseTagInput(newTagsInput),
      newDecision.trim()
    );
    setNewTitle('');
    setNewDescription('');
    setNewTagsInput('Positioning');
    setNewDecision('');
    setFormError(null);
    setIsComposerOpen(false);
  };

  const startEditing = (item: ChecklistItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditDescription(item.description);
    setEditTagsInput(item.tags.join(', '));
    setEditDecision(item.finalDecision);
  };

  const saveEditing = (id: string) => {
    const cleanTitle = editTitle.trim();
    if (!cleanTitle) return;
    onUpdateItem(
      id,
      cleanTitle,
      editDescription.trim(),
      parseTagInput(editTagsInput),
      editDecision.trim()
    );
    setEditingId(null);
  };

  const toggleSuggestedTag = (tag: string, current: string, setter: (v: string) => void) => {
    const parsed = parseTagInput(current);
    if (parsed.includes(tag)) {
      setter(parsed.filter((t) => t !== tag).join(', '));
    } else {
      setter([...parsed, tag].join(', '));
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Overview Card */}
      <div className="rounded-xl border border-white/[0.08] bg-[#10131C] p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#F1F5F9] tracking-tight">
              Research Gap Progress
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Lock in strategic founder decisions and tag gaps by Positioning, Pricing,
              Legal, or Tech Stack.
            </p>
          </div>

          <div className="flex items-baseline gap-3 font-mono">
            <span className="text-2xl font-semibold text-[#F1F5F9]">
              {completedCount}
              <span className="text-[#64748B]">/{totalCount}</span>
            </span>
            <span className="text-xs text-indigo-300">{completionPct}% answered</span>
          </div>
        </div>

        <div
          className="h-2 w-full rounded-full bg-[#090B10] border border-white/[0.05] overflow-hidden"
          role="progressbar"
          aria-valuenow={completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Checklist completion progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-blue-500 transition-[width] duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search questions, decisions, or tags..."
                aria-label="Search checklist questions"
                className="w-full rounded-lg bg-[#10131C] border border-white/[0.08] pl-9 pr-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
              />
            </div>

            <div
              role="group"
              aria-label="Filter checklist status"
              className="inline-flex items-center p-1 rounded-lg bg-[#10131C] border border-white/[0.08]"
            >
              {(
                [
                  { id: 'all', label: `All (${items.length})` },
                  { id: 'open', label: `Open (${totalCount - completedCount})` },
                  { id: 'completed', label: `Completed (${completedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-[#1B2030] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsComposerOpen((prev) => !prev);
              setFormError(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Question
          </button>
        </div>

        {/* Tag Filter Bar */}
        <div
          role="group"
          aria-label="Filter by tag"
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
            All Tags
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

      {/* Inline Add Question Form */}
      {isComposerOpen && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-xl border border-indigo-500/35 bg-[#10131C] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">
              New Deep-Research Question
            </h3>
            <button
              type="button"
              onClick={() => setIsComposerOpen(false)}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
              aria-label="Close new question form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="new-question-title"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Question Title
              </label>
              <input
                id="new-question-title"
                type="text"
                value={newTitle}
                onChange={(e) => {
                  setNewTitle(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g., Have we defined our ideal restaurant customers?"
                autoFocus
                className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="new-question-tags"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Tags (comma-separated)
              </label>
              <input
                id="new-question-tags"
                type="text"
                value={newTagsInput}
                onChange={(e) => setNewTagsInput(e.target.value)}
                placeholder="Positioning, Pricing, Legal, Tech Stack"
                className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
              />
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {SUGGESTED_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      toggleSuggestedTag(tag, newTagsInput, setNewTagsInput)
                    }
                    className={`px-2 py-0.5 text-[11px] rounded border transition-colors ${
                      parseTagInput(newTagsInput).includes(tag)
                        ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                        : 'border-white/10 bg-white/[0.03] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="new-question-desc"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Research Notes / Context
              </label>
              <textarea
                id="new-question-desc"
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Paste research notes, competitor benchmarks, or context..."
                className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
              />
            </div>

            <div>
              <label
                htmlFor="new-question-decision"
                className="block text-xs font-medium text-emerald-300 mb-1.5"
              >
                Final Answer / Decision (Optional)
              </label>
              <textarea
                id="new-question-decision"
                rows={2}
                value={newDecision}
                onChange={(e) => setNewDecision(e.target.value)}
                placeholder="Record the final founder decision once resolved..."
                className="w-full rounded-lg bg-[#090B10] border border-emerald-500/25 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-emerald-500 resize-y"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-400">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setIsComposerOpen(false)}
              className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg whitespace-nowrap shrink-0"
            >
              Save Question
            </button>
          </div>
        </form>
      )}

      {/* Checklist Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">
            {items.length === 0
              ? 'No research questions added yet'
              : 'No matching questions found'}
          </p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            {items.length === 0
              ? 'Add your strategic agency questions to track blind spots and validate positioning.'
              : 'Try clearing your search query or switching the status/tag filters above.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <article
                key={item.id}
                className={`rounded-xl border p-5 transition-colors ${
                  item.completed
                    ? 'border-indigo-500/25 bg-[#10131C]/90'
                    : 'border-white/[0.08] bg-[#10131C] hover:border-white/15'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Question Title
                      </label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg bg-[#090B10] border border-white/15 px-3 py-2 text-sm font-medium text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Tags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editTagsInput}
                        onChange={(e) => setEditTagsInput(e.target.value)}
                        className="w-full rounded-lg bg-[#090B10] border border-white/15 px-3 py-2 text-sm text-[#CBD5E1] focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#94A3B8] mb-1">
                        Research Notes
                      </label>
                      <textarea
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full rounded-lg bg-[#090B10] border border-white/15 px-3 py-2 text-sm text-[#CBD5E1] focus:outline-none focus:border-indigo-500 resize-y"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-emerald-300 mb-1">
                        Final Answer / Decision
                      </label>
                      <textarea
                        rows={2}
                        value={editDecision}
                        onChange={(e) => setEditDecision(e.target.value)}
                        placeholder="Record the final answer or decision..."
                        className="w-full rounded-lg bg-[#090B10] border border-emerald-500/30 px-3 py-2 text-sm text-[#F1F5F9] focus:outline-none focus:border-emerald-500 resize-y"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditing(item.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2.5 flex-1 min-w-0">
                      {/* Unboxed Metadata Line */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                        <span className={item.completed ? 'text-emerald-400' : 'text-amber-400'}>
                          {item.completed ? 'Completed' : 'Open Gap'}
                        </span>
                        {item.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-indigo-300/90">
                              {item.tags.join(' · ')}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {formatShortDate(item.createdAt)}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold tracking-tight text-[#F1F5F9]">
                        {item.title}
                      </h3>

                      {item.description && (
                        <p className="text-sm text-[#94A3B8] leading-relaxed whitespace-pre-wrap">
                          {item.description}
                        </p>
                      )}

                      {item.finalDecision ? (
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.07] px-3.5 py-2.5 space-y-1">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Final Answer / Decision</span>
                          </div>
                          <p className="text-sm text-[#E2E8F0] leading-relaxed whitespace-pre-wrap">
                            {item.finalDecision}
                          </p>
                        </div>
                      ) : (
                        item.completed && (
                          <button
                            type="button"
                            onClick={() => startEditing(item)}
                            className="text-xs text-emerald-400/90 hover:text-emerald-300 underline underline-offset-4"
                          >
                            + Add Final Answer / Decision
                          </button>
                        )
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-1">
                      <div className="flex items-center gap-2.5">
                        <span
                          id={`toggle-label-${item.id}`}
                          className={`text-xs font-medium whitespace-nowrap ${
                            item.completed ? 'text-indigo-300' : 'text-[#94A3B8]'
                          }`}
                        >
                          Completed
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.completed}
                          aria-labelledby={`toggle-label-${item.id}`}
                          onClick={() => onToggleItem(item.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                            item.completed
                              ? 'bg-indigo-600 border-indigo-500'
                              : 'bg-[#1A1F2E] border-white/15 hover:border-white/25'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                              item.completed ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          >
                            {item.completed && (
                              <Check className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1 border-l border-white/[0.08] pl-3">
                        <button
                          type="button"
                          onClick={() => startEditing(item)}
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
                          aria-label={`Edit "${item.title}"`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="p-2 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          aria-label={`Delete "${item.title}"`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
