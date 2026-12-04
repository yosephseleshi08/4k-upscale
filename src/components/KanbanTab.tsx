import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { formatShortDate } from '../services/storage';
import type { KanbanColumnId, KanbanTask } from '../types/workspace';

interface KanbanTabProps {
  tasks: KanbanTask[];
  onAddTask: (title: string, notes: string, column: KanbanColumnId) => void;
  onMoveTask: (id: string, targetColumn: KanbanColumnId) => void;
  onDeleteTask: (id: string) => void;
}

interface ColumnConfig {
  id: KanbanColumnId;
  title: string;
  accentDotClass: string;
}

const COLUMNS: ColumnConfig[] = [
  { id: 'backlog', title: 'Backlog', accentDotClass: 'bg-slate-400' },
  { id: 'in_progress', title: 'In Progress', accentDotClass: 'bg-indigo-400' },
  { id: 'done', title: 'Done', accentDotClass: 'bg-emerald-400' },
];

export const KanbanTab: React.FC<KanbanTabProps> = ({
  tasks,
  onAddTask,
  onMoveTask,
  onDeleteTask,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newColumn, setNewColumn] = useState<KanbanColumnId>('backlog');
  const [showAddForm, setShowAddForm] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    onAddTask(clean, newNotes.trim(), newColumn);
    setNewTitle('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const openColumnQuickAdd = (column: KanbanColumnId) => {
    setNewColumn(column);
    setShowAddForm(true);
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
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#94A3B8]">
          Drag and drop execution cards across columns to keep daily momentum visible.
        </p>

        <button
          type="button"
          onClick={() => openColumnQuickAdd('backlog')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Task
        </button>
      </div>

      {/* Inline New Task Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-indigo-500/35 bg-[#10131C] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">New Execution Task</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06]"
              aria-label="Close new task form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="kanban-task-title"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Task Title
              </label>
              <input
                id="kanban-task-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Buy Cursor AI, Design Website Hero, Write 5 Cold DMs"
                autoFocus
                className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="kanban-task-column"
                className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
              >
                Column
              </label>
              <select
                id="kanban-task-column"
                value={newColumn}
                onChange={(e) => setNewColumn(e.target.value as KanbanColumnId)}
                className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2.5 text-sm text-[#F1F5F9] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              >
                {COLUMNS.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="kanban-task-notes"
              className="block text-xs font-medium text-[#CBD5E1] mb-1.5"
            >
              Notes (Optional)
            </label>
            <input
              id="kanban-task-notes"
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Quick context or acceptance criteria..."
              className="w-full rounded-lg bg-[#090B10] border border-white/12 px-3.5 py-2 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-[#CBD5E1] bg-white/[0.05] hover:bg-white/[0.09] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 rounded-lg"
            >
              Add to Board
            </button>
          </div>
        </form>
      )}

      {/* 3-Column Kanban Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {COLUMNS.map((column, colIndex) => {
          const columnTasks = tasks.filter((t) => t.column === column.id);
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
              className={`rounded-xl border p-4 min-h-[420px] flex flex-col gap-3 transition-colors ${
                isDropTarget
                  ? 'border-indigo-500 bg-indigo-500/[0.06]'
                  : 'border-white/[0.08] bg-[#10131C]'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.07]">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full ${column.accentDotClass}`}
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-sm font-semibold text-[#F1F5F9]">
                    {column.title}
                  </h2>
                  <span className="text-xs font-mono text-[#64748B]">
                    {columnTasks.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openColumnQuickAdd(column.id)}
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/[0.06] transition-colors"
                  aria-label={`Add task to ${column.title}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Tasks Stack */}
              {columnTasks.length === 0 ? (
                <div className="flex-1 rounded-lg border border-dashed border-white/[0.08] flex items-center justify-center p-6 text-center">
                  <span className="text-xs text-[#64748B]">
                    {isDropTarget ? 'Drop task here' : `No tasks in ${column.title}`}
                  </span>
                </div>
              ) : (
                <div className="space-y-3 flex-1">
                  {columnTasks.map((task) => {
                    const isBeingDragged = draggedTaskId === task.id;
                    const prevCol = colIndex > 0 ? COLUMNS[colIndex - 1].id : null;
                    const nextCol =
                      colIndex < COLUMNS.length - 1 ? COLUMNS[colIndex + 1].id : null;

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={handleDragEnd}
                        className={`group rounded-lg border bg-[#090B10] p-4 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                          isBeingDragged
                            ? 'opacity-45 border-indigo-500/60'
                            : 'border-white/[0.08] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <GripVertical
                              className="w-4 h-4 text-[#475569] group-hover:text-[#94A3B8] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <h3 className="text-sm font-medium text-[#F1F5F9] leading-snug">
                              {task.title}
                            </h3>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="p-1 rounded text-[#64748B] hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0"
                            aria-label={`Delete task "${task.title}"`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {task.notes && (
                          <p className="text-xs text-[#94A3B8] leading-relaxed pl-6">
                            {task.notes}
                          </p>
                        )}

                        <div className="pl-6 pt-1 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#64748B]">
                            {formatShortDate(task.createdAt)}
                          </span>

                          <div className="flex items-center gap-1">
                            {prevCol && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task.id, prevCol)}
                                className="p-1 rounded text-[#64748B] hover:text-white hover:bg-white/[0.08] transition-colors"
                                aria-label={`Move "${task.title}" left`}
                                title="Move left"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {nextCol && (
                              <button
                                type="button"
                                onClick={() => onMoveTask(task.id, nextCol)}
                                className="p-1 rounded text-[#64748B] hover:text-white hover:bg-white/[0.08] transition-colors"
                                aria-label={`Move "${task.title}" right`}
                                title="Move right"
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
    </div>
  );
};
