import React, { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate } from '../services/storage';
import type { SopChecklist, SopStep } from '../types/workspace';

interface SopsTabProps {
  sops: SopChecklist[];
  onAddSop: (title: string, category: string, steps: SopStep[]) => void;
  onUpdateSop: (sop: SopChecklist) => void;
  onToggleStep: (sopId: string, stepId: string) => void;
  onResetSteps: (sopId: string) => void;
  onDeleteSop: (sopId: string) => void;
}

export const SopsTab: React.FC<SopsTabProps> = ({
  sops,
  onAddSop,
  onUpdateSop,
  onToggleStep,
  onResetSteps,
  onDeleteSop,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [inlineStepDrafts, setInlineStepDrafts] = useState<Record<string, string>>({});

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSopId, setEditingSopId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState('Delivery');
  const [draftStepsText, setDraftStepsText] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    sops.forEach((s) => {
      if (s.category.trim()) set.add(s.category.trim());
    });
    return Array.from(set);
  }, [sops]);

  const filteredSops = useMemo(() => {
    if (categoryFilter === 'all') return sops;
    return sops.filter((s) => s.category.trim() === categoryFilter);
  }, [sops, categoryFilter]);

  const openNewModal = () => {
    setEditingSopId(null);
    setDraftTitle('');
    setDraftCategory('Delivery');
    setDraftStepsText('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (sop: SopChecklist) => {
    setEditingSopId(sop.id);
    setDraftTitle(sop.title);
    setDraftCategory(sop.category || 'Delivery');
    setDraftStepsText(sop.steps.map((s) => s.text).join('\n'));
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    if (!cleanTitle) {
      setModalError('Enter an SOP title.');
      return;
    }

    const lines = draftStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setModalError('Add at least one step (one step per line).');
      return;
    }

    if (editingSopId) {
      const existing = sops.find((s) => s.id === editingSopId);
      if (!existing) return;
      const mergedSteps: SopStep[] = lines.map((text, idx) => {
        const match = existing.steps[idx];
        return {
          id: match?.id || `step-${Date.now()}-${idx}`,
          text,
          done: match && match.text === text ? match.done : false,
        };
      });
      onUpdateSop({
        ...existing,
        title: cleanTitle,
        category: draftCategory.trim() || 'Operations',
        steps: mergedSteps,
      });
    } else {
      const steps: SopStep[] = lines.map((text, idx) => ({
        id: `step-${Date.now()}-${idx}`,
        text,
        done: false,
      }));
      onAddSop(cleanTitle, draftCategory.trim() || 'Operations', steps);
    }

    setIsModalOpen(false);
    setEditingSopId(null);
    setModalError(null);
  };

  const handleInlineAddStep = (e: React.FormEvent, sop: SopChecklist) => {
    e.preventDefault();
    const text = (inlineStepDrafts[sop.id] || '').trim();
    if (!text) return;
    const newStep: SopStep = {
      id: `step-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text,
      done: false,
    };
    onUpdateSop({
      ...sop,
      steps: [...sop.steps, newStep],
    });
    setInlineStepDrafts((prev) => ({ ...prev, [sop.id]: '' }));
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter SOPs by category"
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
            All SOPs ({sops.length})
          </button>
          {categories.map((cat) => (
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
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          New SOP
        </button>
      </div>

      {/* SOP Checklists Grid */}
      {filteredSops.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/12 bg-[#10131C] p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#F1F5F9]">No SOP checklists yet</p>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Document repeatable agency workflows like your 5-Minute Mockup SOP, Client
            Onboarding, and Pre-Launch QA.
          </p>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            New SOP
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {filteredSops.map((sop) => {
            const doneCount = sop.steps.filter((s) => s.done).length;
            const totalSteps = sop.steps.length;
            const pct = totalSteps > 0 ? Math.round((doneCount / totalSteps) * 100) : 0;

            return (
              <article
                key={sop.id}
                className="rounded-xl border border-white/[0.08] bg-[#10131C] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#64748B]">
                      <span className="text-indigo-300/90 font-medium">
                        {sop.category || 'Operations'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {doneCount}/{totalSteps} complete
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatShortDate(sop.createdAt)}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#F1F5F9] tracking-tight">
                      {sop.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResetSteps(sop.id)}
                      title="Uncheck all steps for a fresh run"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(sop)}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
                      aria-label={`Edit "${sop.title}"`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSop(sop.id)}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      aria-label={`Delete "${sop.title}"`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* SOP Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-[#090B10] border border-white/[0.05] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-[width] duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Checkable Steps */}
                <ul className="space-y-2">
                  {sop.steps.map((step) => (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => onToggleStep(sop.id, step.id)}
                        className={`w-full flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          step.done
                            ? 'border-emerald-500/20 bg-emerald-500/[0.05] text-[#94A3B8]'
                            : 'border-white/[0.06] bg-[#090B10] text-[#E2E8F0] hover:border-white/15'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                            step.done
                              ? 'bg-emerald-500 border-emerald-400 text-[#090B10]'
                              : 'border-white/25 bg-transparent'
                          }`}
                        >
                          {step.done && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span
                          className={`text-sm leading-snug ${
                            step.done ? 'line-through text-[#64748B]' : ''
                          }`}
                        >
                          {step.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Quick Inline Add Step */}
                <form
                  onSubmit={(e) => handleInlineAddStep(e, sop)}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={inlineStepDrafts[sop.id] || ''}
                    onChange={(e) =>
                      setInlineStepDrafts((prev) => ({
                        ...prev,
                        [sop.id]: e.target.value,
                      }))
                    }
                    placeholder="Add a step..."
                    aria-label={`Add step to ${sop.title}`}
                    className="flex-1 rounded-lg bg-[#090B10] border border-white/[0.08] px-3 py-1.5 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!(inlineStepDrafts[sop.id] || '').trim()}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.11] disabled:opacity-40 text-[#E2E8F0] whitespace-nowrap shrink-0"
                  >
                    + Step
                  </button>
                </form>
              </article>
            );
          })}
        </div>
      )}

      {/* New / Edit SOP Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sop-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="sop-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                {editingSopId ? 'Edit SOP Checklist' : 'New SOP Checklist'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close SOP modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="sop-title-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  SOP Title
                </label>
                <input
                  id="sop-title-input"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    setModalError(null);
                  }}
                  placeholder="e.g., 5-Minute Mockup SOP"
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sop-category-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Category
                </label>
                <input
                  id="sop-category-input"
                  type="text"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  placeholder="Outreach Prep, Delivery, Launch..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sop-steps-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Steps (one per line)
                </label>
                <textarea
                  id="sop-steps-input"
                  rows={6}
                  value={draftStepsText}
                  onChange={(e) => {
                    setDraftStepsText(e.target.value);
                    setModalError(null);
                  }}
                  placeholder={'Capture prospect restaurant logo & 3 dish photos\nAudit mobile menu UX\nBuild tap-friendly hero mockup'}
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
                  {editingSopId ? 'Save Changes' : 'Create SOP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
