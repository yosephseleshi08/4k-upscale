/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Bookmark,
  CheckSquare,
  Cloud,
  Download,
  FileCode2,
  FolderLock,
  Kanban,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  RotateCcw,
  X,
  Zap,
} from 'lucide-react';
import { ChecklistTab } from './components/ChecklistTab';
import { ClientVaultTab } from './components/ClientVaultTab';
import { KanbanTab } from './components/KanbanTab';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { SopsTab } from './components/SopsTab';
import { SwipeFileTab } from './components/SwipeFileTab';
import { TemplatesTab } from './components/TemplatesTab';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  deleteSingleCloudItem,
  downloadJsonBackup,
  fetchWorkspaceFromServerApi,
  subscribeToCloudWorkspace,
  syncWorkspaceToFirestore,
  syncWorkspaceToServerApi,
  upsertSingleCloudItem,
  type CloudCollectionName,
} from './services/cloudSync';
import { auth, googleProvider } from './services/firebase';
import {
  DEFAULT_CHECKLIST,
  DEFAULT_CLIENTS,
  DEFAULT_KANBAN_TASKS,
  DEFAULT_SOPS,
  DEFAULT_SWIPE_NOTES,
  DEFAULT_TEMPLATES,
  STORAGE_KEYS,
} from './services/storage';
import type {
  ChecklistItem,
  ClientVaultItem,
  KanbanCategory,
  KanbanColumnId,
  KanbanPriority,
  KanbanTask,
  SopChecklist,
  SopStep,
  SwipeNote,
  TemplateCategory,
  TemplateSnippet,
  WorkspaceSnapshot,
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
    subtitle:
      'Gap Tracker · Deep-research questions, category tags & locked founder decisions',
    breadcrumb: 'Master Checklist',
  },
  swipe: {
    label: 'The Swipe File',
    subtitle:
      'Ideas & Assets · Reference URLs, filterable design tags & web screenshots',
    breadcrumb: 'Swipe File',
  },
  kanban: {
    label: 'The Agency Kanban',
    subtitle:
      'Execution Board · Client & agency sprints across Backlog, Active, Blocked & Done',
    breadcrumb: 'Agency Kanban',
  },
  sops: {
    label: 'SOPs & Launch Checklists',
    subtitle:
      'Repeatable Playbooks · Step-by-step checklists for Mockups, Onboarding & QA',
    breadcrumb: 'SOPs & Checklists',
  },
  clients: {
    label: 'Client Vault',
    subtitle:
      'Restaurant Folders · Menu PDFs, brand colors, domain notes, delivery links & live URLs',
    breadcrumb: 'Client Vault',
  },
  templates: {
    label: 'Templates Library',
    subtitle:
      'Outreach & Scripts · Cold DMs, follow-up snippets & onboarding questions ready to copy',
    breadcrumb: 'Templates Library',
  },
};

class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { errorMessage: string | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { errorMessage: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { errorMessage: error?.message || 'Unexpected workspace error.' };
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div className="min-h-screen bg-[#090B10] text-[#F1F5F9] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-red-500/30 bg-[#10131C] p-6 space-y-4">
            <h1 className="font-display text-lg font-semibold text-white">
              Workspace recovery needed
            </h1>
            <p className="text-xs text-[#94A3B8] leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Reload Command Center
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CommandCenterApp() {
  const [activeTab, setActiveTab] = useLocalStorage<WorkspaceTab>(
    STORAGE_KEYS.ACTIVE_TAB,
    'checklist'
  );
  const [checklist, setChecklist, checklistStorageErr] = useLocalStorage<ChecklistItem[]>(
    STORAGE_KEYS.CHECKLIST,
    DEFAULT_CHECKLIST
  );
  const [swipeNotes, setSwipeNotes, swipeStorageErr] = useLocalStorage<SwipeNote[]>(
    STORAGE_KEYS.SWIPE_FILE,
    DEFAULT_SWIPE_NOTES
  );
  const [kanbanTasks, setKanbanTasks, kanbanStorageErr] = useLocalStorage<KanbanTask[]>(
    STORAGE_KEYS.KANBAN,
    DEFAULT_KANBAN_TASKS
  );
  const [sops, setSops, sopsStorageErr] = useLocalStorage<SopChecklist[]>(
    STORAGE_KEYS.SOPS,
    DEFAULT_SOPS
  );
  const [clients, setClients, clientsStorageErr] = useLocalStorage<ClientVaultItem[]>(
    STORAGE_KEYS.CLIENTS,
    DEFAULT_CLIENTS
  );
  const [templates, setTemplates, templatesStorageErr] = useLocalStorage<
    TemplateSnippet[]
  >(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES);

  const [lastSyncedAt, setLastSyncedAt] = useLocalStorage<number | null>(
    STORAGE_KEYS.LAST_SYNC,
    null
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const storageQuotaReached =
    checklistStorageErr ||
    swipeStorageErr ||
    kanbanStorageErr ||
    sopsStorageErr ||
    clientsStorageErr ||
    templatesStorageErr;

  const currentSnapshot = useMemo<WorkspaceSnapshot>(
    () => ({
      checklist,
      swipeNotes,
      kanbanTasks,
      sops,
      clients,
      templates,
    }),
    [checklist, swipeNotes, kanbanTasks, sops, clients, templates]
  );

  // Firebase Auth listener
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live Cloud Firestore subscription when authenticated
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeToCloudWorkspace(user.uid, {
      onChecklist: (rows) => setChecklist(rows),
      onSwipeNotes: (rows) => setSwipeNotes(rows),
      onKanbanTasks: (rows) => setKanbanTasks(rows),
      onSops: (rows) => setSops(rows),
      onClients: (rows) => setClients(rows),
      onTemplates: (rows) => setTemplates(rows),
      onError: (msg) => {
        setSyncMessage({
          type: 'error',
          text: `Cloud listener issue: ${msg}`,
        });
      },
    });
    return unsub;
  }, [
    user?.uid,
    setChecklist,
    setSwipeNotes,
    setKanbanTasks,
    setSops,
    setClients,
    setTemplates,
  ]);

  // On startup if server API has persisted snapshot and user hasn't synced yet, probe silently
  useEffect(() => {
    if (!authReady || user) return;
    let cancelled = false;
    fetchWorkspaceFromServerApi()
      .then((serverSnap) => {
        if (cancelled || !serverSnap) return;
        const hasLocal = window.localStorage.getItem(STORAGE_KEYS.CHECKLIST) !== null;
        if (!hasLocal) {
          if (serverSnap.checklist?.length) setChecklist(serverSnap.checklist);
          if (serverSnap.swipeNotes?.length) setSwipeNotes(serverSnap.swipeNotes);
          if (serverSnap.kanbanTasks?.length) setKanbanTasks(serverSnap.kanbanTasks);
          if (serverSnap.sops?.length) setSops(serverSnap.sops);
          if (serverSnap.clients?.length) setClients(serverSnap.clients);
          if (serverSnap.templates?.length) setTemplates(serverSnap.templates);
        }
      })
      .catch(() => {
        // Silent fallback to localStorage
      });
    return () => {
      cancelled = true;
    };
  }, [
    authReady,
    user,
    setChecklist,
    setSwipeNotes,
    setKanbanTasks,
    setSops,
    setClients,
    setTemplates,
  ]);

  const showTimedToast = useCallback((type: 'success' | 'error', text: string) => {
    setSyncMessage({ type, text });
    window.setTimeout(() => {
      setSyncMessage((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  }, []);

  const persistSingleChange = useCallback(
    (col: CloudCollectionName, item: Record<string, unknown>, isNew: boolean) => {
      if (!user?.uid) return;
      upsertSingleCloudItem(user.uid, col, item, isNew).catch((err) => {
        showTimedToast(
          'error',
          err instanceof Error ? err.message : 'Cloud write failed.'
        );
      });
    },
    [user?.uid, showTimedToast]
  );

  const deleteSingleChange = useCallback(
    (col: CloudCollectionName, id: string) => {
      if (!user?.uid) return;
      deleteSingleCloudItem(user.uid, col, id).catch((err) => {
        showTimedToast(
          'error',
          err instanceof Error ? err.message : 'Cloud delete failed.'
        );
      });
    },
    [user?.uid, showTimedToast]
  );

  const handleCloudSignIn = async () => {
    if (!auth) {
      showTimedToast('error', 'Firebase is not configured (missing API key).');
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      showTimedToast('success', 'Google Cloud account connected.');
    } catch (err) {
      showTimedToast(
        'error',
        err instanceof Error ? err.message : 'Could not complete Google sign-in.'
      );
    }
  };

  const handleCloudSignOut = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      showTimedToast('success', 'Signed out of Cloud Sync. Local mode active.');
    } catch (err) {
      showTimedToast(
        'error',
        err instanceof Error ? err.message : 'Sign out failed.'
      );
    }
  };

  const handleSyncToCloud = async () => {
    setIsSyncing(true);
    try {
      const apiRes = await syncWorkspaceToServerApi(currentSnapshot);
      if (user?.uid) {
        const { syncedCount } = await syncWorkspaceToFirestore(
          user.uid,
          currentSnapshot
        );
        setLastSyncedAt(Date.now());
        showTimedToast(
          'success',
          `Synced ${syncedCount} records to Cloud Database.`
        );
      } else {
        setLastSyncedAt(apiRes.updatedAt);
        showTimedToast(
          'success',
          'Saved snapshot to Studio Server API. Sign in with Google for cross-device Cloud Sync.'
        );
      }
    } catch (err) {
      showTimedToast(
        'error',
        err instanceof Error ? err.message : 'Cloud sync failed.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDownloadBackup = () => {
    downloadJsonBackup(currentSnapshot);
    showTimedToast('success', 'JSON backup downloaded.');
  };

  // Checklist handlers
  const handleAddChecklistItem = (
    title: string,
    description: string,
    tags: string[],
    finalDecision: string
  ) => {
    const newItem: ChecklistItem = {
      id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description,
      tags,
      finalDecision,
      completed: false,
      createdAt: Date.now(),
    };
    setChecklist((prev) => [newItem, ...prev]);
    persistSingleChange('checklist', newItem as unknown as Record<string, unknown>, true);
  };

  const handleToggleChecklistItem = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, completed: !item.completed };
        persistSingleChange(
          'checklist',
          updated as unknown as Record<string, unknown>,
          false
        );
        return updated;
      })
    );
  };

  const handleUpdateChecklistItem = (
    id: string,
    title: string,
    description: string,
    tags: string[],
    finalDecision: string
  ) => {
    setChecklist((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, title, description, tags, finalDecision };
        persistSingleChange(
          'checklist',
          updated as unknown as Record<string, unknown>,
          false
        );
        return updated;
      })
    );
  };

  const handleDeleteChecklistItem = (id: string) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
    deleteSingleChange('checklist', id);
  };

  // Swipe File handlers
  const handleAddSwipeNote = (
    text: string,
    sourceUrl: string,
    tags: string[],
    imageDataUrl?: string,
    imageName?: string
  ) => {
    const newNote: SwipeNote = {
      id: `swp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      sourceUrl,
      tags,
      imageDataUrl,
      imageName,
      createdAt: Date.now(),
    };
    setSwipeNotes((prev) => [newNote, ...prev]);
    persistSingleChange(
      'swipe_notes',
      newNote as unknown as Record<string, unknown>,
      true
    );
  };

  const handleUpdateSwipeNote = (
    id: string,
    text: string,
    sourceUrl: string,
    tags: string[],
    imageDataUrl?: string,
    imageName?: string
  ) => {
    setSwipeNotes((prev) =>
      prev.map((note) => {
        if (note.id !== id) return note;
        const updated: SwipeNote = {
          ...note,
          text,
          sourceUrl,
          tags,
          imageDataUrl,
          imageName,
        };
        persistSingleChange(
          'swipe_notes',
          updated as unknown as Record<string, unknown>,
          false
        );
        return updated;
      })
    );
  };

  const handleDeleteSwipeNote = (id: string) => {
    setSwipeNotes((prev) => prev.filter((note) => note.id !== id));
    deleteSingleChange('swipe_notes', id);
  };

  // Kanban handlers
  const handleAddKanbanTask = (
    title: string,
    notes: string,
    column: KanbanColumnId,
    priority: KanbanPriority,
    category: KanbanCategory
  ) => {
    const newTask: KanbanTask = {
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      notes: notes || undefined,
      column,
      priority,
      category,
      createdAt: Date.now(),
    };
    setKanbanTasks((prev) => [newTask, ...prev]);
    persistSingleChange(
      'kanban_tasks',
      newTask as unknown as Record<string, unknown>,
      true
    );
  };

  const handleUpdateKanbanTask = (
    id: string,
    title: string,
    notes: string,
    column: KanbanColumnId,
    priority: KanbanPriority,
    category: KanbanCategory
  ) => {
    setKanbanTasks((prev) =>
      prev.map((task) => {
        if (task.id !== id) return task;
        const updated: KanbanTask = {
          ...task,
          title,
          notes: notes || undefined,
          column,
          priority,
          category,
        };
        persistSingleChange(
          'kanban_tasks',
          updated as unknown as Record<string, unknown>,
          false
        );
        return updated;
      })
    );
  };

  const handleMoveKanbanTask = (id: string, targetColumn: KanbanColumnId) => {
    setKanbanTasks((prev) =>
      prev.map((task) => {
        if (task.id !== id) return task;
        const updated = { ...task, column: targetColumn };
        persistSingleChange(
          'kanban_tasks',
          updated as unknown as Record<string, unknown>,
          false
        );
        return updated;
      })
    );
  };

  const handleDeleteKanbanTask = (id: string) => {
    setKanbanTasks((prev) => prev.filter((task) => task.id !== id));
    deleteSingleChange('kanban_tasks', id);
  };

  // SOPs handlers
  const handleAddSop = (title: string, category: string, steps: SopStep[]) => {
    const newSop: SopChecklist = {
      id: `sop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      category,
      steps,
      createdAt: Date.now(),
    };
    setSops((prev) => [newSop, ...prev]);
    persistSingleChange('sops', newSop as unknown as Record<string, unknown>, true);
  };

  const handleUpdateSop = (updatedSop: SopChecklist) => {
    setSops((prev) => prev.map((s) => (s.id === updatedSop.id ? updatedSop : s)));
    persistSingleChange('sops', updatedSop as unknown as Record<string, unknown>, false);
  };

  const handleToggleSopStep = (sopId: string, stepId: string) => {
    setSops((prev) =>
      prev.map((sop) => {
        if (sop.id !== sopId) return sop;
        const updated: SopChecklist = {
          ...sop,
          steps: sop.steps.map((st) =>
            st.id === stepId ? { ...st, done: !st.done } : st
          ),
        };
        persistSingleChange('sops', updated as unknown as Record<string, unknown>, false);
        return updated;
      })
    );
  };

  const handleResetSopSteps = (sopId: string) => {
    setSops((prev) =>
      prev.map((sop) => {
        if (sop.id !== sopId) return sop;
        const updated: SopChecklist = {
          ...sop,
          steps: sop.steps.map((st) => ({ ...st, done: false })),
        };
        persistSingleChange('sops', updated as unknown as Record<string, unknown>, false);
        return updated;
      })
    );
  };

  const handleDeleteSop = (sopId: string) => {
    setSops((prev) => prev.filter((s) => s.id !== sopId));
    deleteSingleChange('sops', sopId);
  };

  // Client Vault handlers
  const handleAddClient = (data: Omit<ClientVaultItem, 'id' | 'createdAt'>) => {
    const newClient: ClientVaultItem = {
      id: `cli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...data,
      createdAt: Date.now(),
    };
    setClients((prev) => [newClient, ...prev]);
    persistSingleChange('clients', newClient as unknown as Record<string, unknown>, true);
  };

  const handleUpdateClient = (updatedClient: ClientVaultItem) => {
    setClients((prev) =>
      prev.map((c) => (c.id === updatedClient.id ? updatedClient : c))
    );
    persistSingleChange(
      'clients',
      updatedClient as unknown as Record<string, unknown>,
      false
    );
  };

  const handleDeleteClient = (id: string) => {
    setClients((prev) => prev.filter((c) => c.id !== id));
    deleteSingleChange('clients', id);
  };

  // Templates handlers
  const handleAddTemplate = (
    title: string,
    category: TemplateCategory,
    content: string
  ) => {
    const newTpl: TemplateSnippet = {
      id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      category,
      content,
      createdAt: Date.now(),
    };
    setTemplates((prev) => [newTpl, ...prev]);
    persistSingleChange('templates', newTpl as unknown as Record<string, unknown>, true);
  };

  const handleUpdateTemplate = (updatedTpl: TemplateSnippet) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === updatedTpl.id ? updatedTpl : t))
    );
    persistSingleChange(
      'templates',
      updatedTpl as unknown as Record<string, unknown>,
      false
    );
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    deleteSingleChange('templates', id);
  };

  const handleResetDemoData = () => {
    setChecklist(DEFAULT_CHECKLIST);
    setSwipeNotes(DEFAULT_SWIPE_NOTES);
    setKanbanTasks(DEFAULT_KANBAN_TASKS);
    setSops(DEFAULT_SOPS);
    setClients(DEFAULT_CLIENTS);
    setTemplates(DEFAULT_TEMPLATES);
    setConfirmReset(false);
    showTimedToast('success', 'Starter studio data restored.');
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
    {
      id: 'sops',
      label: 'SOPs & Checklists',
      sublabel: 'Repeatable Playbooks',
      metric: `${sops.length}`,
      icon: ListChecks,
    },
    {
      id: 'clients',
      label: 'Client Vault',
      sublabel: 'Restaurant Folders',
      metric: `${clients.length}`,
      icon: FolderLock,
    },
    {
      id: 'templates',
      label: 'Templates Library',
      sublabel: 'Scripts & Snippets',
      metric: `${templates.length}`,
      icon: FileCode2,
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
              Ridge Command Center
            </span>
            <span className="text-xs text-[#7D89A3] block mt-0.5">
              Ridge Creative Web Studio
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
      <nav
        aria-label="Workspace sections"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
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

      {/* Cloud Sync & Backup Footer */}
      <div className="px-4 py-4 border-t border-white/[0.08] space-y-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#090B10] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E2E8F0]">
              <Cloud
                className={`w-3.5 h-3.5 ${
                  user ? 'text-emerald-400' : 'text-indigo-400'
                }`}
              />
              {user ? 'Cloud Sync Active' : 'Local + Server Fallback'}
            </span>
          </div>

          {user ? (
            <div className="space-y-2">
              <p className="text-[11px] text-[#94A3B8] truncate">
                {user.email || user.displayName || 'Connected account'}
              </p>
              <button
                type="button"
                onClick={handleCloudSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-white/10 text-[#CBD5E1] hover:text-white hover:bg-white/[0.05] transition-colors"
              >
                <LogOut className="w-3 h-3" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[11px] text-[#64748B] leading-snug">
                Connect Google for multi-device Cloud Firestore sync.
              </p>
              <button
                type="button"
                onClick={handleCloudSignIn}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 hover:bg-indigo-600/30 transition-colors"
              >
                <LogIn className="w-3 h-3" />
                Connect Cloud Sync
              </button>
            </div>
          )}

          {lastSyncedAt && (
            <p className="text-[10px] font-mono text-[#64748B]">
              Last synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#CBD5E1] transition-colors px-1"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Restore starter templates
          </button>
        ) : (
          <div className="rounded-lg border border-white/10 bg-[#090B10] p-2.5 space-y-2">
            <p className="text-[11px] text-[#CBD5E1]">
              Reset all modules to starter examples?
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
      <aside className="hidden lg:block w-[272px] shrink-0 sticky top-0 h-screen">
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
        <header className="sticky top-0 z-20 h-16 bg-[#090B10]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-[#94A0B8] hover:text-white hover:bg-white/[0.06]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap">
                Ridge Command Center
              </span>
              <span className="hidden sm:inline text-[#475569]" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#F1F5F9] truncate">
                {currentMeta.breadcrumb}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/10 bg-[#10131C] hover:border-white/25 text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap shrink-0"
              title="Download full JSON backup of all modules"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Download JSON Backup</span>
              <span className="md:hidden">JSON</span>
            </button>

            <button
              type="button"
              onClick={handleSyncToCloud}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-indigo-500/35 bg-indigo-600/15 hover:bg-indigo-600/25 disabled:opacity-60 text-indigo-200 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {isSyncing ? 'Syncing...' : 'Sync to Cloud'}
              </span>
              <span className="sm:hidden">Sync</span>
            </button>

            <button
              type="button"
              onClick={() => setQuickCaptureOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ Quick Capture</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-5 py-7 md:px-10 md:py-9">
          <div className="max-w-[1220px] mx-auto space-y-7">
            <div className="space-y-1.5 border-b border-white/[0.08] pb-6">
              <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#F1F5F9] [text-wrap:balance]">
                {currentMeta.label}
              </h1>
              <p className="text-sm text-[#94A3B8]">{currentMeta.subtitle}</p>
            </div>

            {syncMessage && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
                  syncMessage.type === 'error'
                    ? 'border-red-500/35 bg-red-500/10 text-red-200'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                <span>{syncMessage.text}</span>
                <button
                  type="button"
                  onClick={() => setSyncMessage(null)}
                  className="text-current opacity-70 hover:opacity-100"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {storageQuotaReached && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
              >
                Browser localStorage quota reached. Use Download JSON Backup or Sync to
                Cloud to protect your data.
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
                onUpdateNote={handleUpdateSwipeNote}
                onDeleteNote={handleDeleteSwipeNote}
              />
            )}

            {activeTab === 'kanban' && (
              <KanbanTab
                tasks={kanbanTasks}
                onAddTask={handleAddKanbanTask}
                onUpdateTask={handleUpdateKanbanTask}
                onMoveTask={handleMoveKanbanTask}
                onDeleteTask={handleDeleteKanbanTask}
              />
            )}

            {activeTab === 'sops' && (
              <SopsTab
                sops={sops}
                onAddSop={handleAddSop}
                onUpdateSop={handleUpdateSop}
                onToggleStep={handleToggleSopStep}
                onResetSteps={handleResetSopSteps}
                onDeleteSop={handleDeleteSop}
              />
            )}

            {activeTab === 'clients' && (
              <ClientVaultTab
                clients={clients}
                onAddClient={handleAddClient}
                onUpdateClient={handleUpdateClient}
                onDeleteClient={handleDeleteClient}
              />
            )}

            {activeTab === 'templates' && (
              <TemplatesTab
                templates={templates}
                onAddTemplate={handleAddTemplate}
                onUpdateTemplate={handleUpdateTemplate}
                onDeleteTemplate={handleDeleteTemplate}
              />
            )}
          </div>
        </main>
      </div>

      {/* Global Quick Capture Modal */}
      <QuickCaptureModal
        isOpen={quickCaptureOpen}
        onClose={() => setQuickCaptureOpen(false)}
        onCaptureSwipe={(text, sourceUrl, tags) => {
          handleAddSwipeNote(text, sourceUrl, tags);
          showTimedToast('success', 'Saved to Swipe File.');
        }}
        onCaptureKanban={(title, notes, priority, category) => {
          handleAddKanbanTask(title, notes, 'backlog', priority, category);
          showTimedToast('success', 'Added task to Kanban Backlog.');
        }}
        onCaptureChecklist={(title, description, tags) => {
          handleAddChecklistItem(title, description, tags, '');
          showTimedToast('success', 'Added question to Master Checklist.');
        }}
        onCaptureTemplate={(title, content) => {
          handleAddTemplate(title, 'other', content);
          showTimedToast('success', 'Saved snippet to Templates Library.');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <WorkspaceErrorBoundary>
      <CommandCenterApp />
    </WorkspaceErrorBoundary>
  );
}
