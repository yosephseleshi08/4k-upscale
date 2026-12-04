import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Settings,
  Trash2,
  CheckCircle2,
  Circle,
  Pencil,
  Check,
  X,
  HelpCircle,
  FileUp,
} from 'lucide-react';
import type { QuestionItem } from '../types/vault';
import {
  parseMarkdownQuestions,
  type ParsedQuestionDraft,
} from '../services/markdownImport';
import { MarkdownImportModal } from './MarkdownImportModal';

interface QuestionsSectionProps {
  questions: QuestionItem[];
  onSaveQuestions: (next: QuestionItem[], immediate?: boolean) => void;
  focusedQuestionId?: string | null;
}

export const QuestionsSection: React.FC<QuestionsSectionProps> = ({
  questions,
  onSaveQuestions,
  focusedQuestionId,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [openGearId, setOpenGearId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleText, setEditingTitleText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    items: ParsedQuestionDraft[];
  } | null>(null);

  useEffect(() => {
    if (!focusedQuestionId) return;
    const el = document.getElementById(`question-card-${focusedQuestionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedQuestionId]);

  useEffect(() => {
    if (!openGearId) return;
    const close = () => setOpenGearId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openGearId]);

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const now = Date.now();
    const item: QuestionItem = {
      id: `q_${crypto.randomUUID()}`,
      title,
      answered: false,
      showAnswer: true,
      showDescription: true,
      answer: '',
      description: '',
      createdAt: now,
      updatedAt: now,
    };
    onSaveQuestions([item, ...questions], true);
    setNewTitle('');
  };

  const updateQuestion = (
    id: string,
    patch: Partial<QuestionItem>,
    immediate: boolean
  ) => {
    const next = questions.map((q) =>
      q.id === id ? { ...q, ...patch, updatedAt: Date.now() } : q
    );
    onSaveQuestions(next, immediate);
  };

  const handleSaveTitle = (id: string) => {
    const trimmed = editingTitleText.trim();
    if (trimmed) {
      updateQuestion(id, { title: trimmed }, true);
    }
    setEditingTitleId(null);
  };

  const handleDelete = (id: string) => {
    const next = questions.filter((q) => q.id !== id);
    onSaveQuestions(next, true);
    setConfirmDeleteId(null);
  };

  const handleMarkdownFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseMarkdownQuestions(text);
    setImportPreview({
      fileName: file.name,
      items: parsed,
    });
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    const selectedItems = importPreview.items.filter((item) => item.selected);
    if (selectedItems.length === 0) return;

    const now = Date.now();
    const createdQuestions: QuestionItem[] = selectedItems.map((draft, idx) => ({
      id: `q_${crypto.randomUUID()}`,
      title: draft.title,
      answered: false,
      showAnswer: true,
      showDescription: true,
      answer: '',
      description: draft.description,
      createdAt: now + idx,
      updatedAt: now + idx,
    }));

    onSaveQuestions([...createdQuestions, ...questions], true);
    setImportPreview(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Questions
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Keep questions you want to explore, research, and answer over time.
        </p>
      </div>

      <form
        onSubmit={handleAddQuestion}
        className="flex flex-wrap items-center gap-2 p-4 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-xs"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Write a question to investigate..."
          className="flex-1 min-w-[220px] px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Question</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,text/markdown,text/plain"
          onChange={(e) => void handleMarkdownFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B0D12] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <FileUp className="w-4 h-4" />
          <span>Import .md</span>
        </button>
      </form>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#131720]/60 p-12 text-center">
          <HelpCircle className="w-9 h-9 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
          <h2 className="text-base font-medium text-slate-900 dark:text-slate-100 mb-1">
            No questions stored yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Add any question above to track your answers and notes.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => {
            const isHighlighted = focusedQuestionId === q.id;
            return (
              <div
                key={q.id}
                id={`question-card-${q.id}`}
                className={`rounded-xl bg-white dark:bg-[#131720] border p-5 shadow-xs space-y-4 transition-colors ${
                  isHighlighted
                    ? 'border-slate-500 dark:border-slate-400'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Header row: Title + Status + Gear + Trash */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-[200px]">
                    {editingTitleId === q.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingTitleText}
                          onChange={(e) => setEditingTitleText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveTitle(q.id);
                            if (e.key === 'Escape') setEditingTitleId(null);
                          }}
                          autoFocus
                          className="flex-1 px-3 py-1.5 rounded-lg text-base font-medium bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTitle(q.id)}
                          aria-label="Save question title"
                          className="p-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTitleId(null)}
                          aria-label="Cancel editing title"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 group">
                        <h3 className="text-base font-medium leading-snug text-slate-900 dark:text-slate-100 break-words">
                          {q.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTitleId(q.id);
                            setEditingTitleText(q.title);
                          }}
                          aria-label="Edit question title"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 relative">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(q.id, { answered: !q.answered }, true)
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        q.answered
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-50 dark:bg-[#0B0D12] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {q.answered ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                      <span>{q.answered ? 'Answered' : 'Unanswered'}</span>
                    </button>

                    <div
                      className="relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenGearId((prev) => (prev === q.id ? null : q.id))
                        }
                        aria-label="Question field settings"
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Settings className="w-4 h-4" />
                      </button>

                      {openGearId === q.id && (
                        <div className="absolute right-0 mt-2 w-60 z-20 rounded-xl bg-white dark:bg-[#181D27] border border-slate-200 dark:border-slate-700 shadow-lg p-3 space-y-2.5">
                          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                            Visible Boxes
                          </p>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={q.showAnswer}
                            onClick={() =>
                              updateQuestion(
                                q.id,
                                { showAnswer: !q.showAnswer },
                                true
                              )
                            }
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              Show Answer Box
                            </span>
                            <span
                              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                                q.showAnswer
                                  ? 'bg-emerald-600 justify-end'
                                  : 'bg-slate-300 dark:bg-slate-700 justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={q.showDescription}
                            onClick={() =>
                              updateQuestion(
                                q.id,
                                { showDescription: !q.showDescription },
                                true
                              )
                            }
                            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                          >
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              Show Description Box
                            </span>
                            <span
                              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                                q.showDescription
                                  ? 'bg-amber-500 justify-end'
                                  : 'bg-slate-300 dark:bg-slate-700 justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(q.id)}
                      aria-label="Delete question"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {confirmDeleteId === q.id && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60">
                    <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                      Permanently delete this question and its notes?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDelete(q.id)}
                        className="px-3 py-1 rounded-md text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                      >
                        Delete Permanently
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Green Answer Box */}
                {q.showAnswer && (
                  <div className="rounded-xl p-3.5 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/90 dark:border-emerald-800/60 space-y-1.5">
                    <label
                      htmlFor={`answer-${q.id}`}
                      className="block text-xs font-semibold tracking-wide text-emerald-800 dark:text-emerald-300"
                    >
                      My Answer
                    </label>
                    <textarea
                      id={`answer-${q.id}`}
                      value={q.answer}
                      onChange={(e) =>
                        updateQuestion(q.id, { answer: e.target.value }, false)
                      }
                      onBlur={() => updateQuestion(q.id, {}, true)}
                      rows={3}
                      placeholder="Write your answer or findings here..."
                      className="w-full px-3 py-2 rounded-lg text-sm bg-white/85 dark:bg-[#0B0D12]/80 border border-emerald-200 dark:border-emerald-900/60 text-slate-900 dark:text-slate-100 placeholder:text-emerald-700/40 dark:placeholder:text-emerald-300/35 focus:outline-none focus:border-emerald-500 resize-y"
                    />
                  </div>
                )}

                {/* Yellow Description Box */}
                {q.showDescription && (
                  <div className="rounded-xl p-3.5 bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/90 dark:border-amber-800/60 space-y-1.5">
                    <label
                      htmlFor={`desc-${q.id}`}
                      className="block text-xs font-semibold tracking-wide text-amber-800 dark:text-amber-300"
                    >
                      Description / Explanation
                    </label>
                    <textarea
                      id={`desc-${q.id}`}
                      value={q.description}
                      onChange={(e) =>
                        updateQuestion(
                          q.id,
                          { description: e.target.value },
                          false
                        )
                      }
                      onBlur={() => updateQuestion(q.id, {}, true)}
                      rows={3}
                      placeholder="Add background context, links, or explanation..."
                      className="w-full px-3 py-2 rounded-lg text-sm bg-white/85 dark:bg-[#0B0D12]/80 border border-amber-200 dark:border-amber-900/60 text-slate-900 dark:text-slate-100 placeholder:text-amber-700/40 dark:placeholder:text-amber-300/35 focus:outline-none focus:border-amber-500 resize-y"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <MarkdownImportModal
        mode="questions"
        isOpen={Boolean(importPreview)}
        fileName={importPreview?.fileName ?? ''}
        questions={importPreview?.items ?? []}
        onToggleQuestion={(itemId) =>
          setImportPreview((prev) =>
            prev
              ? {
                  ...prev,
                  items: prev.items.map((item) =>
                    item.id === itemId
                      ? { ...item, selected: !item.selected }
                      : item
                  ),
                }
              : null
          )
        }
        onToggleAll={(selected) =>
          setImportPreview((prev) =>
            prev
              ? {
                  ...prev,
                  items: prev.items.map((item) => ({ ...item, selected })),
                }
              : null
          )
        }
        onConfirm={handleConfirmImport}
        onClose={() => setImportPreview(null)}
      />
    </div>
  );
};
