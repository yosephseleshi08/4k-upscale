/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckSquare,
  Kanban,
  Menu,
  RotateCcw,
  X,
} from 'lucide-react';
import { ChecklistTab } from './components/ChecklistTab';
import { KanbanTab } from './components/KanbanTab';
import { SwipeFileTab } from './components/SwipeFileTab';
import {
  DEFAULT_CHECKLIST,
  DEFAULT_KANBAN_TASKS,
  DEFAULT_SWIPE_NOTES,
  STORAGE_KEYS,
  loadFromStorage,
  saveToStorage,
} from './services/storage';
import type {
  ChecklistItem,
  KanbanColumnId,
  KanbanTask,
  SwipeNote,
  WorkspaceTab,
} from './types/workspace';

const TAB_META: Record<
  WorkspaceTab,
  {
    label: string;
    subtitle: string;
    breadcrumb: string;
  }
> = {
  checklist: {
    label: 'The Master Checklist',
    subtitle: 'Gap Tracker · Deep-research questions & founder positioning checks',
    breadcrumb: 'Master Checklist',
  },
  swipe: {
    label: 'The Swipe File',
    subtitle: 'Ideas & Assets · Saved web design screenshots, hooks, and inspiration',
    breadcrumb: 'Swipe File',
  },
  kanban: {
    label: 'The Agency Kanban',
    subtitle: 'Execution Board · Daily studio sprints from Backlog to Done',
    breadcrumb: 'Agency Kanban',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    loadFromStorage<WorkspaceTab>(STORAGE_KEYS.ACTIVE_TAB, 'checklist')
  );

  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    loadFromStorage<ChecklistItem[]>(STORAGE_KEYS.CHECKLIST, DEFAULT_CHECKLIST)
  );

  const [swipeNotes, setSwipeNotes] = useState<SwipeNote[]>(() =>
    loadFromStorage<SwipeNote[]>(STORAGE_KEYS.SWIPE_FILE, DEFAULT_SWIPE_NOTES)
  );

  const [kanbanTasks, setKanbanTasks] = useState<KanbanTask[]>(() =>
    loadFromStorage<KanbanTask[]>(STORAGE_KEYS.KANBAN, DEFAULT_KANBAN_TASKS)
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.ACTIVE_TAB, activeTab);
  }, [activeTab]);

  useEffect(() => {
    const ok = saveToStorage(STORAGE_KEYS.CHECKLIST, checklist);
    if (!ok) {
      setStorageWarning('Browser localStorage quota reached. Older items may not persist.');
    }
  }, [checklist]);

  useEffect(() => {
    const ok = saveToStorage(STORAGE_KEYS.SWIPE_FILE, swipeNotes);
    if (!ok) {
      setStorageWarning(
        'Browser localStorage quota reached while saving image assets. Remove a large screenshot to free space.'
      );
    } else {
      setStorageWarning(null);
    }
  }, [swipeNotes]);

  useEffect(() => {
    const ok = saveToStorage(STORAGE_KEYS.KANBAN, kanbanTasks);
    if (!ok) {
      setStorageWarning('Browser localStorage quota reached. Tasks may not persist.');
    }
  }, [kanbanTasks]);

  // Checklist handlers
  const handleAddChecklistItem = (title: string, description: string) => {
    const newItem: ChecklistItem = {
      id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      completed: false,
      createdAt: Date.now(),
    };
    setChecklist((prev) => [newItem, ...prev]);
  };

  const handleToggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleUpdateChecklistItem = (
    id: string,
    title: string,
    description: string
  ) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, title, description } : item
      )
    );
  };

  const handleDeleteChecklistItem = (id: string) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  };

  // Swipe File handlers
  const handleAddSwipeNote = (
    text: string,
    imageDataUrl?: string,
    imageName?: string
  ) => {
    const newNote: SwipeNote = {
      id: `swp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      imageDataUrl,
      imageName,
      createdAt: Date.now(),
    };
    setSwipeNotes((prev) => [newNote, ...prev]);
  };

  const handleDeleteSwipeNote = (id: string) => {
    setSwipeNotes((prev) => prev.filter((note) => note.id !== id));
  };

  // Kanban handlers
  const handleAddKanbanTask = (
    title: string,
    notes: string,
    column: KanbanColumnId
  ) => {
    const newTask: KanbanTask = {
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      notes: notes || undefined,
      column,
      createdAt: Date.now(),
    };
    setKanbanTasks((prev) => [newTask, ...prev]);
  };

  const handleMoveKanbanTask = (id: string, targetColumn: KanbanColumnId) => {
    setKanbanTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, column: targetColumn } : task
      )
    );
  };

  const handleDeleteKanbanTask = (id: string) => {
    setKanbanTasks((prev) => prev.filter((task) => task.id !== id));
  };

  const handleResetDemoData = () => {
    setChecklist(DEFAULT_CHECKLIST);
    setSwipeNotes(DEFAULT_SWIPE_NOTES);
    setKanbanTasks(DEFAULT_KANBAN_TASKS);
    setConfirmReset(false);
    setStorageWarning(null);
  };

  const completedChecklistCount = checklist.filter((i) => i.completed).length;
  const openTasksCount = kanbanTasks.filter((t) => t.column !== 'done').length;

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    sublabel: string;
    metric: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'checklist',
      label: 'Master Checklist',
      sublabel: 'Gap Tracker',
      metric: `${completedChecklistCount}/${checklist.length}`,
      icon: CheckSquare,
    },
    {
      id: 'swipe',
      label: 'Swipe File',
      sublabel: 'Ideas & Assets',
      metric: `${swipeNotes.length}`,
      icon: Bookmark,
    },
    {
      id: 'kanban',
      label: 'Agency Kanban',
      sublabel: 'Execution Board',
      metric: `${openTasksCount}`,
      icon: Kanban,
    },
  ];

  const currentMeta = TAB_META[activeTab];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0D1017] border-r border-white/[0.08]">
      {/* Studio Brand Zone */}
      <div className="px-6 py-5 border-b border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white block whitespace-nowrap">
              Ridge Creative
            </span>
            <span className="text-xs text-[#7D89A3] block mt-0.5">
              Agency Knowledge Base
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06]"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary Sidebar Navigation */}
      <nav aria-label="Workspace sections" className="flex-1 px-3 py-5 space-y-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600/20 to-blue-600/10 text-white border border-indigo-500/35'
                  : 'text-[#94A0B8] hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-indigo-400' : 'text-[#64748B]'
                  }`}
                />
                <div className="min-w-0">
                  <span className="block text-sm font-medium truncate">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-[#64748B] truncate">
                    {item.sublabel}
                  </span>
                </div>
              </div>

              <span
                className={`text-xs font-mono shrink-0 ${
                  isActive ? 'text-indigo-300' : 'text-[#64748B]'
                }`}
              >
                {item.metric}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="px-5 py-4 border-t border-white/[0.08] space-y-3">
        <div className="text-xs text-[#64748B] space-y-0.5">
          <p className="text-[#94A0B8] font-medium">Ridge Creative Web Studio</p>
          <p>Auto-saved locally in browser</p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#CBD5E1] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Restore starter templates
          </button>
        ) : (
          <div className="rounded-lg border border-white/10 bg-[#090B10] p-2.5 space-y-2">
            <p className="text-[11px] text-[#CBD5E1]">
              Reset all tabs to starter examples?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDemoData}
                className="px-2.5 py-1 text-[11px] font-medium rounded bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1 text-[11px] font-medium rounded bg-white/[0.06] hover:bg-white/[0.1] text-[#94A0B8]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090B10] text-[#F1F5F9] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Header */}
        <header className="sticky top-0 z-20 h-16 bg-[#090B10]/90 backdrop-blur-md border-b border-white/[0.08] px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#64748B] whitespace-nowrap">Ridge Creative</span>
              <span className="text-[#475569]" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#F1F5F9] truncate">
                {currentMeta.breadcrumb}
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-xs font-mono text-[#64748B] whitespace-nowrap shrink-0">
            <span>{completedChecklistCount}/{checklist.length} gaps resolved</span>
            <span aria-hidden="true">·</span>
            <span>{swipeNotes.length} swipe items</span>
            <span aria-hidden="true">·</span>
            <span>{openTasksCount} active tasks</span>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-6 py-8 md:px-10 md:py-10">
          <div className="max-w-[1160px] mx-auto space-y-8">
            <div className="space-y-1.5 border-b border-white/[0.08] pb-6">
              <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F5F9] [text-wrap:balance]">
                {currentMeta.label}
              </h1>
              <p className="text-sm text-[#94A0B8]">{currentMeta.subtitle}</p>
            </div>

            {storageWarning && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
              >
                {storageWarning}
              </div>
            )}

            {activeTab === 'checklist' && (
              <ChecklistTab
                items={checklist}
                onAddItem={handleAddChecklistItem}
                onToggleItem={handleToggleChecklistItem}
                onUpdateItem={handleUpdateChecklistItem}
                onDeleteItem={handleDeleteChecklistItem}
              />
            )}

            {activeTab === 'swipe' && (
              <SwipeFileTab
                notes={swipeNotes}
                onAddNote={handleAddSwipeNote}
                onDeleteNote={handleDeleteSwipeNote}
              />
            )}

            {activeTab === 'kanban' && (
              <KanbanTab
                tasks={kanbanTasks}
                onAddTask={handleAddKanbanTask}
                onMoveTask={handleMoveKanbanTask}
                onDeleteTask={handleDeleteKanbanTask}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
