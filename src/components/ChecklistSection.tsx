import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Check,
  Pencil,
  Trash2,
  X,
  ListChecks,
  FileUp,
} from 'lucide-react';
import type { ChecklistCollection, ChecklistTask } from '../types/vault';
import {
  parseMarkdownChecklist,
  type ParsedChecklistTask,
} from '../services/markdownImport';
import { MarkdownImportModal } from './MarkdownImportModal';

interface ChecklistSectionProps {
  checklists: ChecklistCollection[];
  onSaveChecklists: (next: ChecklistCollection[], immediate?: boolean) => void;
  focusedChecklistId?: string | null;
}

export const ChecklistSection: React.FC<ChecklistSectionProps> = ({
  checklists,
  onSaveChecklists,
  focusedChecklistId,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    checklists[0]?.id ?? null
  );
  const [creatingList, setCreatingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');

  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState('');

  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(
    null
  );

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    title: string;
    tasks: ParsedChecklistTask[];
  } | null>(null);

  useEffect(() => {
    if (focusedChecklistId) {
      const exists = checklists.some((c) => c.id === focusedChecklistId);
      if (exists) setSelectedId(focusedChecklistId);
    }
  }, [focusedChecklistId, checklists]);

  useEffect(() => {
    if (checklists.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !checklists.some((c) => c.id === selectedId)) {
      setSelectedId(checklists[0].id);
    }
  }, [checklists, selectedId]);

  const activeChecklist = useMemo(
    () => checklists.find((c) => c.id === selectedId) ?? null,
    [checklists, selectedId]
  );

  const handleCreateChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newListTitle.trim();
    if (!title) return;
    const now = Date.now();
    const created: ChecklistCollection = {
      id: `chk_${crypto.randomUUID()}`,
      title,
      tasks: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...checklists];
    onSaveChecklists(next, true);
    setSelectedId(created.id);
    setNewListTitle('');
    setCreatingList(false);
  };

  const handleRenameChecklist = (id: string) => {
    const trimmed = renameTitle.trim();
    if (!trimmed) {
      setRenamingListId(null);
      return;
    }
    const next = checklists.map((list) =>
      list.id === id ? { ...list, title: trimmed, updatedAt: Date.now() } : list
    );
    onSaveChecklists(next, true);
    setRenamingListId(null);
  };

  const handleDeleteChecklist = (id: string) => {
    const next = checklists.filter((list) => list.id !== id);
    onSaveChecklists(next, true);
    setConfirmDeleteListId(null);
  };

  const updateActiveTasks = (
    updater: (tasks: ChecklistTask[]) => ChecklistTask[],
    immediate = true
  ) => {
    if (!activeChecklist) return;
    const next = checklists.map((list) =>
      list.id === activeChecklist.id
        ? { ...list, tasks: updater(list.tasks), updatedAt: Date.now() }
        : list
    );
    onSaveChecklists(next, immediate);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || !activeChecklist) return;
    const task: ChecklistTask = {
      id: `task_${crypto.randomUUID()}`,
      title,
      completed: false,
      createdAt: Date.now(),
    };
    updateActiveTasks((tasks) => [...tasks, task], true);
    setNewTaskTitle('');
  };

  const handleToggleTask = (taskId: string) => {
    updateActiveTasks(
      (tasks) =>
        tasks.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        ),
      true
    );
  };

  const handleSaveTaskRename = (taskId: string) => {
    const trimmed = editingTaskTitle.trim();
    if (!trimmed) {
      setEditingTaskId(null);
      return;
    }
    updateActiveTasks(
      (tasks) =>
        tasks.map((t) => (t.id === taskId ? { ...t, title: trimmed } : t)),
      true
    );
    setEditingTaskId(null);
  };

  const handleDeleteTask = (taskId: string) => {
    updateActiveTasks(
      (tasks) => tasks.filter((t) => t.id !== taskId),
      true
    );
  };

  const handleMarkdownFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseMarkdownChecklist(text, file.name);
    setImportPreview({
      fileName: file.name,
      title: parsed.suggestedTitle,
      tasks: parsed.tasks,
    });
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    const title = importPreview.title.trim();
    const selectedTasks = importPreview.tasks.filter((t) => t.selected);
    if (!title || selectedTasks.length === 0) return;

    const now = Date.now();
    const created: ChecklistCollection = {
      id: `chk_${crypto.randomUUID()}`,
      title,
      tasks: selectedTasks.map((t, idx) => ({
        id: `task_${crypto.randomUUID()}`,
        title: t.title,
        completed: t.completed,
        createdAt: now + idx,
      })),
      createdAt: now,
      updatedAt: now,
    };

    onSaveChecklists([created, ...checklists], true);
    setSelectedId(created.id);
    setImportPreview(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Checklist
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize separate checklists and track tasks cleanly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileUp className="w-4 h-4" />
            <span>Import .md</span>
          </button>

          <button
            type="button"
            onClick={() => setCreatingList(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>New Checklist</span>
          </button>
        </div>
      </div>

      {creatingList && (
        <form
          onSubmit={handleCreateChecklist}
          className="flex flex-wrap items-center gap-2 p-4 rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-xs"
        >
          <input
            type="text"
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            autoFocus
            placeholder="Checklist title (e.g., Weekend Groceries, Packing List)"
            className="flex-1 min-w-[220px] px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatingList(false);
                setNewListTitle('');
              }}
              className="px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {checklists.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#131720]/60 p-12 text-center">
          <ListChecks className="w-9 h-9 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
          <h2 className="text-base font-medium text-slate-900 dark:text-slate-100 mb-1">
            No checklists yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
            Create your first checklist to start tracking tasks.
          </p>
          <button
            type="button"
            onClick={() => setCreatingList(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Create Checklist</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Checklists Selector */}
          <div className="lg:col-span-4 space-y-2">
            {checklists.map((list) => {
              const isSelected = list.id === activeChecklist?.id;
              const doneCount = list.tasks.filter((t) => t.completed).length;
              const totalCount = list.tasks.length;
              return (
                <div
                  key={list.id}
                  onClick={() => {
                    if (renamingListId !== list.id) {
                      setSelectedId(list.id);
                    }
                  }}
                  className={`group rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-white dark:bg-[#131720] border-slate-400 dark:border-slate-600 shadow-xs'
                      : 'bg-white/60 dark:bg-[#131720]/50 border-slate-200 dark:border-slate-800/80 hover:bg-white dark:hover:bg-[#131720]'
                  }`}
                >
                  {renamingListId === list.id ? (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={renameTitle}
                        onChange={(e) => setRenameTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameChecklist(list.id);
                          if (e.key === 'Escape') setRenamingListId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-md text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameChecklist(list.id)}
                        aria-label="Save checklist title"
                        className="p-1.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingListId(null)}
                        aria-label="Cancel rename"
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {list.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {totalCount === 0
                            ? 'No tasks'
                            : `${doneCount} of ${totalCount} completed`}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingListId(list.id);
                            setRenameTitle(list.title);
                          }}
                          aria-label={`Rename ${list.title}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteListId(list.id)}
                          aria-label={`Delete ${list.title}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {confirmDeleteListId === list.id && (
                    <div
                      className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                        Delete checklist?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteChecklist(list.id)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteListId(null)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Active Checklist Tasks */}
          {activeChecklist && (
            <div className="lg:col-span-8 bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {activeChecklist.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {activeChecklist.tasks.filter((t) => t.completed).length} /{' '}
                    {activeChecklist.tasks.length} tasks done
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddTask} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a task..."
                  className="flex-1 px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Task</span>
                </button>
              </form>

              {activeChecklist.tasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No tasks in this checklist yet. Add one above.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {activeChecklist.tasks.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    return (
                      <li
                        key={task.id}
                        className="py-3 flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={task.completed}
                            aria-label={`Mark "${task.title}" as ${
                              task.completed ? 'incomplete' : 'completed'
                            }`}
                            onClick={() => handleToggleTask(task.id)}
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              task.completed
                                ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500'
                                : 'bg-white dark:bg-[#0B0D12] border-slate-300 dark:border-slate-700 hover:border-slate-500 dark:hover:border-slate-500'
                            }`}
                          >
                            {task.completed && (
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            )}
                          </button>

                          {isEditing ? (
                            <input
                              type="text"
                              value={editingTaskTitle}
                              onChange={(e) => setEditingTaskTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTaskRename(task.id);
                                if (e.key === 'Escape') setEditingTaskId(null);
                              }}
                              onBlur={() => handleSaveTaskRename(task.id)}
                              autoFocus
                              className="flex-1 px-2.5 py-1 rounded-md text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                            />
                          ) : (
                            <span
                              onClick={() => handleToggleTask(task.id)}
                              className={`text-sm cursor-pointer select-none break-words transition-colors ${
                                task.completed
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {task.title}
                            </span>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTaskId(task.id);
                                setEditingTaskTitle(task.title);
                              }}
                              aria-label={`Edit ${task.title}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              aria-label={`Delete ${task.title}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <MarkdownImportModal
        mode="checklist"
        isOpen={Boolean(importPreview)}
        fileName={importPreview?.fileName ?? ''}
        checklistTitle={importPreview?.title ?? ''}
        tasks={importPreview?.tasks ?? []}
        onChangeChecklistTitle={(title) =>
          setImportPreview((prev) => (prev ? { ...prev, title } : null))
        }
        onToggleTask={(taskId) =>
          setImportPreview((prev) =>
            prev
              ? {
                  ...prev,
                  tasks: prev.tasks.map((t) =>
                    t.id === taskId ? { ...t, selected: !t.selected } : t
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
                  tasks: prev.tasks.map((t) => ({ ...t, selected })),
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
