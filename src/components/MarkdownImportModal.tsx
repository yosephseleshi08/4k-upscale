import React, { useEffect } from 'react';
import {
  Check,
  CheckSquare,
  FileText,
  HelpCircle,
  Upload,
  X,
} from 'lucide-react';
import type {
  ParsedChecklistTask,
  ParsedQuestionDraft,
} from '../services/markdownImport';

interface ChecklistPreviewProps {
  mode: 'checklist';
  isOpen: boolean;
  fileName: string;
  checklistTitle: string;
  tasks: ParsedChecklistTask[];
  onChangeChecklistTitle: (title: string) => void;
  onToggleTask: (id: string) => void;
  onToggleAll: (selected: boolean) => void;
  onConfirm: () => void;
  onClose: () => void;
}

interface QuestionsPreviewProps {
  mode: 'questions';
  isOpen: boolean;
  fileName: string;
  questions: ParsedQuestionDraft[];
  onToggleQuestion: (id: string) => void;
  onToggleAll: (selected: boolean) => void;
  onConfirm: () => void;
  onClose: () => void;
}

type MarkdownImportModalProps = ChecklistPreviewProps | QuestionsPreviewProps;

export const MarkdownImportModal: React.FC<MarkdownImportModalProps> = (
  props
) => {
  const { isOpen, onClose } = props;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isChecklist = props.mode === 'checklist';
  const totalCount = isChecklist ? props.tasks.length : props.questions.length;
  const selectedCount = isChecklist
    ? props.tasks.filter((t) => t.selected).length
    : props.questions.filter((q) => q.selected).length;
  const allSelected = totalCount > 0 && selectedCount === totalCount;

  const canConfirm = isChecklist
    ? selectedCount > 0 && props.checklistTitle.trim().length > 0
    : selectedCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="md-import-preview-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
              {isChecklist ? (
                <CheckSquare className="w-4 h-4" />
              ) : (
                <HelpCircle className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="md-import-preview-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                {isChecklist
                  ? 'Preview Markdown Checklist Import'
                  : 'Preview Markdown Questions Import'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                <FileText className="w-3 h-3 shrink-0" />
                <span className="truncate">{props.fileName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close import preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {isChecklist && (
            <div className="space-y-1.5">
              <label
                htmlFor="md-checklist-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Checklist Title
              </label>
              <input
                id="md-checklist-title"
                type="text"
                value={props.checklistTitle}
                onChange={(e) => props.onChangeChecklistTitle(e.target.value)}
                placeholder="Enter checklist title..."
                className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
              />
            </div>
          )}

          {totalCount === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0D12]/60 p-8 text-center space-y-2">
              <Upload className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {isChecklist
                  ? 'No Markdown list items found'
                  : 'No questions or headers found'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {isChecklist
                  ? 'Make sure your .md file uses list syntax such as "- Item", "* Item", or "1. Item".'
                  : 'Make sure your .md file uses headers (# Question) or list items ending with a question mark (?).'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
                  {selectedCount} of {totalCount} selected to import
                </span>
                <button
                  type="button"
                  onClick={() => props.onToggleAll(!allSelected)}
                  className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline underline-offset-2"
                >
                  {allSelected ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              {isChecklist ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B0D12]/50">
                  {props.tasks.map((task) => (
                    <li
                      key={task.id}
                      onClick={() => props.onToggleTask(task.id)}
                      className="px-3.5 py-2.5 flex items-center gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={task.selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          props.onToggleTask(task.id);
                        }}
                        className={`w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          task.selected
                            ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-[#131720] border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {task.selected && (
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        )}
                      </button>

                      <span
                        className={`text-sm flex-1 break-words ${
                          task.selected
                            ? 'text-slate-800 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-500 line-through'
                        }`}
                      >
                        {task.title}
                      </span>

                      {task.completed && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                          Checked
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="space-y-3">
                  {props.questions.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => props.onToggleQuestion(item.id)}
                      className={`rounded-xl border p-3.5 cursor-pointer transition-colors space-y-2 ${
                        item.selected
                          ? 'bg-slate-50/70 dark:bg-[#0B0D12]/70 border-slate-200 dark:border-slate-800'
                          : 'bg-slate-50/30 dark:bg-[#0B0D12]/30 border-slate-200/60 dark:border-slate-800/50 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={item.selected}
                            onClick={(e) => {
                              e.stopPropagation();
                              props.onToggleQuestion(item.id);
                            }}
                            className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              item.selected
                                ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                                : 'bg-white dark:bg-[#131720] border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {item.selected && (
                              <Check className="w-3 h-3 stroke-[2.5]" />
                            )}
                          </button>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 break-words">
                            {item.title}
                          </p>
                        </div>

                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          {item.source === 'header' ? 'Header' : 'Question ?'}
                        </span>
                      </div>

                      {item.description && (
                        <div className="ml-7 rounded-lg p-2.5 bg-amber-50/85 dark:bg-amber-950/25 border border-amber-200/90 dark:border-amber-800/60">
                          <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 mb-0.5">
                            Description (Yellow Box)
                          </p>
                          <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                            {item.description}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B0D12]/60 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={props.onConfirm}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-45 disabled:pointer-events-none transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>
              {isChecklist
                ? `Import Checklist (${selectedCount})`
                : `Import Questions (${selectedCount})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
