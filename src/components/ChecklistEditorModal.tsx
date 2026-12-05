import React, { useEffect, useState } from 'react';
import {
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ChecklistCollection, ChecklistTask } from '../types/vault';

interface ChecklistEditorModalProps {
  checklist: ChecklistCollection | null;
  onClose: () => void;
  onRenameChecklist: (id: string, title: string) => void;
  onAddTask: (checklistId: string, title: string) => void;
  onToggleTask: (checklistId: string, taskId: string) => void;
  onRenameTask: (checklistId: string, taskId: string, title: string) => void;
  onDeleteTask: (checklistId: string, taskId: string) => void;
  onReorderTasks: (
    checklistId: string,
    reorderedTasks: ChecklistTask[]
  ) => void;
  onDeleteChecklist: (id: string) => void;
}

export const ChecklistEditorModal: React.FC<ChecklistEditorModalProps> = ({
  checklist,
  onClose,
  onRenameChecklist,
  onAddTask,
  onToggleTask,
  onRenameTask,
  onDeleteTask,
  onReorderTasks,
  onDeleteChecklist,
}) => {
  const [draftTitle, setDraftTitle] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskTitle, setEditingTaskTitle] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    position: 'above' | 'below';
  } | null>(null);

  useEffect(() => {
    if (checklist) {
      setDraftTitle(checklist.title);
      setNewTaskTitle('');
      setEditingTaskId(null);
      setEditingTaskTitle('');
      setConfirmDelete(false);
      setDraggedTaskId(null);
      setDropTarget(null);
    }
  }, [checklist?.id]);

  useEffect(() => {
    if (checklist && editingTaskId === null) {
      setDraftTitle(checklist.title);
    }
  }, [checklist?.title, checklist, editingTaskId]);

  useEffect(() => {
    if (!checklist) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingTaskId) {
          setEditingTaskId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [checklist, editingTaskId, onClose]);

  if (!checklist) return null;

  const doneCount = checklist.tasks.filter((t) => t.completed).length;

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setDraftTitle(checklist.title);
      return;
    }
    if (trimmed !== checklist.title) {
      onRenameChecklist(checklist.id, trimmed);
    }
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddTask(checklist.id, trimmed);
    setNewTaskTitle('');
  };

  const commitTaskRename = (taskId: string) => {
    const trimmed = editingTaskTitle.trim();
    if (trimmed) {
      onRenameTask(checklist.id, taskId, trimmed);
    }
    setEditingTaskId(null);
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!draggedTaskId || draggedTaskId === targetId) {
      if (dropTarget) setDropTarget(null);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'above' : 'below';
    if (
      dropTarget?.id !== targetId ||
      dropTarget?.position !== position
    ) {
      setDropTarget({ id: targetId, position });
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const sourceId = draggedTaskId || e.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) {
      setDraggedTaskId(null);
      setDropTarget(null);
      return;
    }

    const fromIndex = checklist.tasks.findIndex((t) => t.id === sourceId);
    const targetIndex = checklist.tasks.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || targetIndex === -1) {
      setDraggedTaskId(null);
      setDropTarget(null);
      return;
    }

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'above' : 'below';

    const updated = [...checklist.tasks];
    const [moved] = updated.splice(fromIndex, 1);
    const adjustedTargetIndex = updated.findIndex((t) => t.id === targetId);
    const insertAt =
      position === 'above' ? adjustedTargetIndex : adjustedTargetIndex + 1;
    updated.splice(insertAt, 0, moved);

    onReorderTasks(checklist.id, updated);
    setDraggedTaskId(null);
    setDropTarget(null);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDropTarget(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checklist-editor-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          commitTitle();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Modal Header: Rename Checklist */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="editor-checklist-title"
              id="checklist-editor-modal-title"
              className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              Edit Checklist
            </label>
            <button
              type="button"
              onClick={() => {
                commitTitle();
                onClose();
              }}
              aria-label="Close checklist editor"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="editor-checklist-title"
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitTitle();
                  (e.currentTarget as HTMLInputElement).blur();
                }
              }}
              placeholder="Checklist title"
              className="flex-1 px-3.5 py-2 rounded-lg text-base font-semibold bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
            />
            {draftTitle.trim() !== checklist.title &&
              draftTitle.trim().length > 0 && (
                <button
                  type="button"
                  onClick={commitTitle}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Title</span>
                </button>
              )}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {checklist.tasks.length === 0
              ? 'No tasks yet'
              : `${doneCount} of ${checklist.tasks.length} tasks completed · Drag handle to reorder`}
          </p>
        </div>

        {/* Modal Body: Add + Manage Tasks */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <form onSubmit={handleAddTaskSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add a new task..."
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

          {checklist.tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks in this checklist yet. Add one above.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-[#0B0D12]/40">
              {checklist.tasks.map((task) => {
                const isEditing = editingTaskId === task.id;
                const isDragging = draggedTaskId === task.id;
                const showDropAbove =
                  dropTarget?.id === task.id && dropTarget.position === 'above';
                const showDropBelow =
                  dropTarget?.id === task.id && dropTarget.position === 'below';

                return (
                  <li
                    key={task.id}
                    draggable={!isEditing}
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onDragOver={(e) => handleDragOver(e, task.id)}
                    onDrop={(e) => handleDrop(e, task.id)}
                    onDragEnd={handleDragEnd}
                    className={`px-3.5 py-3 flex items-center justify-between gap-3 transition-colors ${
                      isDragging ? 'opacity-45' : ''
                    } ${
                      showDropAbove
                        ? 'border-t-2 border-t-slate-900 dark:border-t-slate-100'
                        : ''
                    } ${
                      showDropBelow
                        ? 'border-b-2 border-b-slate-900 dark:border-b-slate-100'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <span
                        aria-hidden="true"
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>

                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={task.completed}
                        aria-label={`Mark "${task.title}" as ${
                          task.completed ? 'incomplete' : 'completed'
                        }`}
                        onClick={() => onToggleTask(checklist.id, task.id)}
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
                            if (e.key === 'Enter') commitTaskRename(task.id);
                            if (e.key === 'Escape') setEditingTaskId(null);
                          }}
                          onBlur={() => commitTaskRename(task.id)}
                          autoFocus
                          className="flex-1 px-2.5 py-1 rounded-md text-sm bg-white dark:bg-[#131720] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                      ) : (
                        <span
                          className={`text-sm break-words ${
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
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(checklist.id, task.id)}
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

        {/* Modal Footer: Delete Checklist & Done */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B0D12]/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Checklist</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Delete this checklist?
              </span>
              <button
                type="button"
                onClick={() => {
                  onDeleteChecklist(checklist.id);
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors"
              >
                Delete Permanently
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              commitTitle();
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors ml-auto"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
