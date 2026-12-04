export type WorkspaceTab = 'checklist' | 'swipe' | 'kanban';

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  createdAt: number;
}

export interface SwipeNote {
  id: string;
  text: string;
  imageDataUrl?: string;
  imageName?: string;
  createdAt: number;
}

export type KanbanColumnId = 'backlog' | 'in_progress' | 'done';

export interface KanbanTask {
  id: string;
  title: string;
  notes?: string;
  column: KanbanColumnId;
  createdAt: number;
}
