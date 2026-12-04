import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate } from '../services/storage';
import type {
  KanbanCategory,
  KanbanColumnId,
  KanbanPriority,
  KanbanTask,
} from '../types/workspace';

interface KanbanTabProps {
  tasks: KanbanTask[];
  onAddTask: (
    title: string,
    notes: string,
    column: KanbanColumnId,
    priority: KanbanPriority,
    category: KanbanCategory
  ) => void;
  onUpdateTask: (
    id: string,
    title: string,
    notes: string,
    column: KanbanColumnId,
    priority: KanbanPriority,
    category: KanbanCategory
  ) => void;
  onMoveTask: (id: string, targetColumn: KanbanColumnId) => void;
  onDeleteTask: (id: string) => void;
}

interface ColumnConfig {
  id: KanbanColumnId;
  title: string;
  dotColor: string;
}

const COLUMNS: ColumnConfig[] = [
  { id: 'backlog', title: 'Backlog', dotColor: 'bg-slate-400' },
  { id: 'in_progress', title: 'In Progress', dotColor: 'bg-indigo-400' },
  { id: 'blocked', title: 'Blocked / Waiting on Client', dotColor: 'bg-amber-400' },
  { id: 'done', title: 'Done', dotColor: 'bg-emerald-400' },
];

const PRIORITY_LABEL: Record<KanbanPriority, { text: string; colorClass: string }> = {
  high: { text: 'High Priority', colorClass: 'text-red-400' },
  medium: { text: 'Medium', colorClass: 'text-amber-300' },
  low: { text: 'Low', colorClass: 'text-[#94A3B8]' },
};

const CATEGORY_LABEL: Record<KanbanCategory, string> = {
  client_work: 'Client Work',
  internal_agency: 'Internal Agency',
};

export const KanbanTab: React.FC<KanbanTabProps> = ({
  tasks,
  onAddTask,
  onUpdateTask,
  onMoveTask,
  onDeleteTask,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | KanbanCategory>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | KanbanPriority>('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftColumn, setDraftColumn] = useState<KanbanColumnId>('backlog');
  const [draftPriority, setDraftPriority] = useState<KanbanPriority>('medium');
  const [draftCategory, setDraftCategory] = useState<KanbanCategory>('client_work');

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, categoryFilter, priorityFilter]);

  const openNewModal = (column: KanbanColumnId) => {
    setEditingTaskId(null);
    setDraftTitle('');
    setDraftNotes('');
    setDraftColumn(column);
    setDraftPriority('medium');
    setDraftCategory('client_work');
    setIsModalOpen(true);
  };

  const openEditModal = (task: KanbanTask) => {
    setEditingTaskId(task.id);
    setDraftTitle(task.title);
    setDraftNotes(task.notes || '');
    setDraftColumn(task.column);
    setDraftPriority(task.priority);
    setDraftCategory(task.category);
    setIsModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftTitle.trim();
    if (!clean) return;

    if (editingTaskId) {
      onUpdateTask(
        editingTaskId,
        clean,
        draftNotes.trim(),
        draftColumn,
        draftPriority,
        draftCategory
      );
    } else {
      onAddTask(
        clean,
        draftNotes.trim(),
        draftColumn,
        draftPriority,
        draftCategory
      );
    }
    setIsModalOpen(false);
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleColumnDragOver = (e: React.DragEvent, colId: KanbanColumnId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colId) {
      setDragOverColumn(colId);
    }
  };

  const handleColumnDrop = (e: React.DragEvent, targetCol: KanbanColumnId) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    if (droppedId) {
      onMoveTask(droppedId, targetCol);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  return (
    <div className="space-y-6">
      {/* Filters & Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by category"
            className="inline-flex items-center p-1 rounded-lg bg-[#10131C] border border-white/[0.08]"
          >
            {(
              [
                { id: 'all', label: 'All Work' },
                { id: 'client_work', label: 'Client Work' },
                { id: 'internal_agency', label: 'Internal Agency' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCategoryFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === opt.id
                    ? 'bg-[#1B2030] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Filter by priority"
            className="inline-flex items-center p-1 rounded-lg bg-[#10131C] border border-white/[0.08]"
          >
            {(
              [
                { id: 'all', label: 'Any Priority' },
                { id: 'high', label: 'High' },
                { id: 'medium', label: 'Medium' },
                { id: 'low', label: 'Low' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPriorityFilter(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  priorityFilter === opt.id
                    ? 'bg-[#1B2030] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => openNewModal('backlog')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Task
        </button>
      </div>

      {/* 4-Column Kanban Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        {COLUMNS.map((column, colIndex) => {
          const columnTasks = filteredTasks.filter((t) => t.column === column.id);
          const isDropTarget = dragOverColumn === column.id;

          return (
            <div
              key={column.id}
              onDragOver={(e) => handleColumnDragOver(e, column.id)}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                if (dragOverColumn === column.id) setDragOverColumn(null);
              }}
              onDrop={(e) => handleColumnDrop(e, column.id)}
              className={`rounded-xl border p-3.5 min-h-[460px] flex flex-col gap-3 transition-colors ${
                isDropTarget
                  ? 'border-indigo-500 bg-indigo-500/[0.06]'
                  : 'border-white/[0.08] bg-[#10131C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${column.dotColor}`}
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-xs font-semibold text-[#F1F5F9] truncate">
                    {column.title}
                  </h2>
                  <span className="text-xs font-mono text-[#64748B] shrink-0">
                    {columnTasks.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openNewModal(column.id)}
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
                  aria-label={`Add task to ${column.title}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {columnTasks.length === 0 ? (
                <div className="flex-1 rounded-lg border border-dashed border-white/[0.08] flex items-center justify-center p-5 text-center">
                  <span className="text-xs text-[#64748B]">
                    {isDropTarget ? 'Drop task here' : 'Empty'}
                  </span>
                </div>
              ) : (
                <div className="space-y-2.5 flex-1">
                  {columnTasks.map((task) => {
                    const isBeingDragged = draggedTaskId === task.id;
                    const prevCol = colIndex > 0 ? COLUMNS[colIndex - 1].id : null;
                    const nextCol =
                      colIndex < COLUMNS.length - 1 ? COLUMNS[colIndex + 1].id : null;
                    const priorityMeta = PRIORITY_LABEL[task.priority];

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => openEditModal(task)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditModal(task);
                          }
                        }}
                        className={`group rounded-lg border bg-[#090B10] p-3.5 space-y-2 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                          isBeingDragged
                            ? 'opacity-45 border-indigo-500/60'
                            : 'border-white/[0.08] hover:border-indigo-500/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className={priorityMeta.colorClass}>
                              {priorityMeta.text}
                            </span>
                            <span className="text-[#475569]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[#94A3B8] truncate">
                              {CATEGORY_LABEL[task.category]}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-1.5">
                          <GripVertical
                            className="w-3.5 h-3.5 text-[#475569] group-hover:text-[#94A3B8] shrink-0 mt-0.5 cursor-grab"
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-medium text-[#F1F5F9] leading-snug">
                            {task.title}
                          </h3>
                        </div>

                        {task.notes && (
                          <p className="text-xs text-[#94A3B8] leading-relaxed pl-5 line-clamp-2">
                            {task.notes}
                          </p>
                        )}

                        <div className="pl-5 pt-1 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#64748B]">
                            {formatShortDate(task.createdAt)}
                          </span>

                          <div className="flex items-center gap-1">
                            {prevCol && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveTask(task.id, prevCol);
                                }}
                                className="p-1 rounded text-[#64748B] hover:text-white hover:bg-white/[0.08] transition-colors"
                                aria-label={`Move "${task.title}" left`}
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {nextCol && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onMoveTask(task.id, nextCol);
                                }}
                                className="p-1 rounded text-[#64748B] hover:text-white hover:bg-white/[0.08] transition-colors"
                                aria-label={`Move "${task.title}" right`}
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add / Edit Task Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kanban-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-xl bg-[#10131C] border border-white/12 shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2
                id="kanban-modal-title"
                className="font-display text-base font-semibold text-[#F1F5F9]"
              >
                {editingTaskId ? 'Edit Task' : 'New Execution Task'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
                aria-label="Close task modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              <div>
                <label
                  htmlFor="kanban-modal-title-input"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Task Title
                </label>
                <input
                  id="kanban-modal-title-input"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g., Design Website Hero"
                  autoFocus
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="kanban-modal-column"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Column
                  </label>
                  <select
                    id="kanban-modal-column"
                    value={draftColumn}
                    onChange={(e) => setDraftColumn(e.target.value as KanbanColumnId)}
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kanban-modal-priority"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Priority
                  </label>
                  <select
                    id="kanban-modal-priority"
                    value={draftPriority}
                    onChange={(e) => setDraftPriority(e.target.value as KanbanPriority)}
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kanban-modal-category"
                    className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="kanban-modal-category"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as KanbanCategory)}
                    className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3 py-2 text-xs text-[#F1F5F9] focus:outline-none focus:border-indigo-500"
                  >
                    <option value="client_work">Client Work</option>
                    <option value="internal_agency">Internal Agency</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="kanban-modal-notes"
                  className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
                >
                  Notes
                </label>
                <textarea
                  id="kanban-modal-notes"
                  rows={3}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Next steps, client blockers, or acceptance criteria..."
                  className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 resize-y"
                />
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-white/[0.08]">
                {editingTaskId ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTask(editingTaskId);
                      setIsModalOpen(false);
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
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!draftTitle.trim()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 rounded-lg"
                  >
                    {editingTaskId ? 'Save Changes' : 'Add Task'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
