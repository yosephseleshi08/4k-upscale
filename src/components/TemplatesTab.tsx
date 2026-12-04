import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate } from '../services/storage';
import type { TemplateCategory, TemplateSnippet } from '../types/workspace';

interface TemplatesTabProps {
  templates: TemplateSnippet[];
  onAddTemplate: (title: string, category: TemplateCategory, content: string) => void;
  onUpdateTemplate: (template: TemplateSnippet) => void;
  onDeleteTemplate: (id: string) => void;
}

const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  outreach_scripts: 'Outreach Scripts',
  follow_up: 'Follow-up Messages',
  onboarding_questions: 'Onboarding Questions',
  other: 'Other',
};

export const TemplatesTab: React.FC<TemplatesTabProps> = ({
  templates,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | TemplateCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateSnippet | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] =
    useState<TemplateCategory>('outreach_scripts');
  const [draftContent, setDraftContent] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q) ||
        CATEGORY_LABELS[t.category].toLowerCase().includes(q)
      );
    });
  }, [templates, categoryFilter, searchQuery]);

  const handleCopy = async (e: React.MouseEvent, template: TemplateSnippet) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(template.content);
      setCopiedId(template.id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === template.id ? null : cur));
      }, 1800);
    } catch {
      // Clipboard API blocked
    }
  };

  const openNewModal = () => {
    setEditingTemplate(null);
    setDraftTitle('');
    setDraftCategory('outreach_scripts');
    setDraftContent('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (tpl: TemplateSnippet) => {
    setEditingTemplate(tpl);
    setDraftTitle(tpl.title);
    setDraftCategory(tpl.category);
    setDraftContent(tpl.content);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    const cleanContent = draftContent.trim();
    if (!cleanTitle || !cleanContent) {
      setModalError('Enter both a template title and snippet text.');
      return;
    }

    if (editingTemplate) {
      onUpdateTemplate({
        ...editingTemplate,
        title: cleanTitle,
        category: draftCategory,
        content: cleanContent,
      });
    } else {
      onAddTemplate(cleanTitle, draftCategory, cleanContent);
    }

    setIsModalOpen(false);
    setEditingTemplate(null);
    setModalError(null);
  };

  return (
    <div className="space-y-6">
      {/* Search & Category Controls */}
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
              placeholder="Search scripts, follow-ups, or snippets..."
              aria-label="Search templates library"
              className="w-full rounded-lg bg-[#10131C] border border-white/[0.08] pl-9 pr-3 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Template
          </button>
        </div>

        <div
          role="group"
          aria-label="Filter templates by category"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                : 'bg-[#10131C] border-white/[0.08] text-[#94A3B8] hover:text-white'
            }`}
          >
            All Templates ({templates.length})
          </button>
          {(Object.keys(CATEGORY_LABELS) as TemplateCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat === categoryFilter ? 'all' : cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                  : 'bg-[#10131C] border-white/[0.08] text-[#94A3B8] hover:text-white'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Templates List */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">No matching templates</p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Store outreach scripts, 48-hour follow-up DMs, and onboarding questionnaires
            ready for one-click copying.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {filteredTemplates.map((tpl) => {
            const isCopied = copiedId === tpl.id;
            return (
              <article
                key={tpl.id}
                onClick={() => openEditModal(tpl)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openEditModal(tpl);
                  }
                }}
                className="rounded-xl border border-white/[0.08] bg-[#10131C] hover:border-indigo-500/40 p-5 space-y-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className="text-indigo-300/90 font-medium">
                        {CATEGORY_LABELS[tpl.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatShortDate(tpl.createdAt)}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#F1F5F9] tracking-tight">
                      {tpl.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleCopy(e, tpl)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        isCopied
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border-white/10 bg-[#090B10] hover:border-indigo-500/40 text-[#E2E8F0]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-indigo-400" />
                          Copy to Clipboard
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTemplate(tpl.id);
                      }}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      aria-label={`Delete "${tpl.title}"`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-white/[0.06] bg-[#090B10] p-3.5">
                  <p className="text-sm text-[#CBD5E1] leading-relaxed whitespace-pre-wrap line-clamp-6">
                    {tpl.content}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New / Edit Template Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="template-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                {editingTemplate ? 'Edit Template Snippet' : 'New Template Snippet'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close template modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="template-title-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Template Title
                </label>
                <input
                  id="template-title-input"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="e.g., Cold Instagram DM — Mobile Menu Mockup"
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="template-category-select"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Category
                </label>
                <select
                  id="template-category-select"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as TemplateCategory)}
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-sm text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                >
                  <option value="outreach_scripts">Outreach Scripts</option>
                  <option value="follow_up">Follow-up Messages</option>
                  <option value="onboarding_questions">Onboarding Questions</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="template-content-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Snippet Text
                </label>
                <textarea
                  id="template-content-input"
                  rows={7}
                  value={draftContent}
                  onChange={(e) => {
                    setDraftContent(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="Write your outreach script, follow-up message, or onboarding questions..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>

              {modalError && (
                <p role="alert" className="text-xs text-red-400">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  {editingTemplate ? 'Save Changes' : 'Save Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
