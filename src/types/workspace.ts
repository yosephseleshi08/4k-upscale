export type WorkspaceTab =
  | 'checklist'
  | 'swipe'
  | 'kanban'
  | 'sops'
  | 'clients'
  | 'templates';

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  tags: string[];
  finalDecision: string;
  completed: boolean;
  createdAt: number;
}

export interface SwipeNote {
  id: string;
  text: string;
  sourceUrl: string;
  tags: string[];
  imageDataUrl?: string;
  imageName?: string;
  createdAt: number;
}

export type KanbanColumnId = 'backlog' | 'in_progress' | 'blocked' | 'done';
export type KanbanPriority = 'high' | 'medium' | 'low';
export type KanbanCategory = 'client_work' | 'internal_agency';

export interface KanbanTask {
  id: string;
  title: string;
  notes?: string;
  column: KanbanColumnId;
  priority: KanbanPriority;
  category: KanbanCategory;
  createdAt: number;
}

export interface SopStep {
  id: string;
  text: string;
  done: boolean;
}

export interface SopChecklist {
  id: string;
  title: string;
  category: string;
  steps: SopStep[];
  createdAt: number;
}

export type ClientStatus = 'onboarding' | 'active' | 'launched' | 'paused';

export interface ClientVaultItem {
  id: string;
  restaurantName: string;
  contactName: string;
  status: ClientStatus;
  brandColors: string;
  menuPdfUrl: string;
  domainNotes: string;
  deliveryLinks: string;
  liveUrl: string;
  createdAt: number;
}

export type TemplateCategory =
  | 'outreach_scripts'
  | 'follow_up'
  | 'onboarding_questions'
  | 'other';

export interface TemplateSnippet {
  id: string;
  title: string;
  category: TemplateCategory;
  content: string;
  createdAt: number;
}

export interface WorkspaceSnapshot {
  checklist: ChecklistItem[];
  swipeNotes: SwipeNote[];
  kanbanTasks: KanbanTask[];
  sops: SopChecklist[];
  clients: ClientVaultItem[];
  templates: TemplateSnippet[];
  exportedAt?: string;
}
