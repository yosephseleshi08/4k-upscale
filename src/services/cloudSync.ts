import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';
import type {
  ChecklistItem,
  ClientVaultItem,
  KanbanTask,
  SopChecklist,
  SwipeNote,
  TemplateSnippet,
  WorkspaceSnapshot,
} from '../types/workspace';

export type CloudCollectionName =
  | 'checklist'
  | 'swipe_notes'
  | 'kanban_tasks'
  | 'sops'
  | 'clients'
  | 'templates';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

function toEpochMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

function clampStr(val: unknown, max: number): string {
  return typeof val === 'string' ? val.slice(0, max) : '';
}

function clampTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    .map((t) => t.trim().slice(0, 50))
    .slice(0, 10);
}

function toFirestorePayload(
  col: CloudCollectionName,
  uid: string,
  item: Record<string, unknown>,
  isCreate: boolean
): Record<string, unknown> {
  const safeId = sanitizeId(String(item.id || ''));
  const baseTimestamps = isCreate
    ? { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    : { updatedAt: serverTimestamp() };

  const identity = isCreate ? { id: safeId, ownerId: uid } : {};

  switch (col) {
    case 'checklist': {
      const title = clampStr(item.title, 300) || 'Untitled Question';
      return {
        ...identity,
        title,
        description: clampStr(item.description, 4000),
        tags: clampTags(item.tags),
        finalDecision: clampStr(item.finalDecision, 4000),
        completed: Boolean(item.completed),
        ...baseTimestamps,
      };
    }
    case 'swipe_notes': {
      const text = clampStr(item.text, 8000);
      const sourceUrl = clampStr(item.sourceUrl, 2048);
      const imageDataUrl = clampStr(item.imageDataUrl, 450000);
      const imageName = clampStr(item.imageName, 256);
      return {
        ...identity,
        text: text || (!imageDataUrl && !sourceUrl ? 'Saved note' : ''),
        sourceUrl,
        tags: clampTags(item.tags),
        imageDataUrl,
        imageName,
        ...baseTimestamps,
      };
    }
    case 'kanban_tasks': {
      const validColumns = ['backlog', 'in_progress', 'blocked', 'done'];
      const validPriorities = ['high', 'medium', 'low'];
      const validCategories = ['client_work', 'internal_agency'];
      const column = validColumns.includes(String(item.column))
        ? String(item.column)
        : 'backlog';
      const priority = validPriorities.includes(String(item.priority))
        ? String(item.priority)
        : 'medium';
      const category = validCategories.includes(String(item.category))
        ? String(item.category)
        : 'internal_agency';
      return {
        ...identity,
        title: clampStr(item.title, 300) || 'Untitled Task',
        notes: clampStr(item.notes, 4000),
        column,
        priority,
        category,
        ...baseTimestamps,
      };
    }
    case 'sops': {
      const rawSteps = Array.isArray(item.steps) ? item.steps : [];
      const steps = rawSteps.slice(0, 40).map((s: Record<string, unknown>, idx) => ({
        id: sanitizeId(String(s?.id || `step_${idx + 1}`)),
        text: clampStr(s?.text, 500) || 'Step',
        done: Boolean(s?.done),
      }));
      return {
        ...identity,
        title: clampStr(item.title, 200) || 'Untitled SOP',
        category: clampStr(item.category, 100),
        steps,
        ...baseTimestamps,
      };
    }
    case 'clients': {
      const validStatuses = ['active', 'onboarding', 'launched', 'paused'];
      const status = validStatuses.includes(String(item.status))
        ? String(item.status)
        : 'active';
      return {
        ...identity,
        restaurantName: clampStr(item.restaurantName, 200) || 'Restaurant Client',
        contactName: clampStr(item.contactName, 150),
        status,
        brandColors: clampStr(item.brandColors, 200),
        menuPdfUrl: clampStr(item.menuPdfUrl, 2048),
        domainNotes: clampStr(item.domainNotes, 2000),
        deliveryLinks: clampStr(item.deliveryLinks, 2000),
        liveUrl: clampStr(item.liveUrl, 2048),
        ...baseTimestamps,
      };
    }
    case 'templates': {
      const validCats = [
        'outreach_scripts',
        'follow_up',
        'onboarding_questions',
        'other',
      ];
      const category = validCats.includes(String(item.category))
        ? String(item.category)
        : 'other';
      return {
        ...identity,
        title: clampStr(item.title, 200) || 'Untitled Template',
        category,
        content: clampStr(item.content, 8000) || '...',
        ...baseTimestamps,
      };
    }
  }
}

export async function syncWorkspaceToFirestore(
  uid: string,
  snapshot: WorkspaceSnapshot
): Promise<{ syncedCount: number }> {
  const collections: Array<{
    name: CloudCollectionName;
    items: Array<Record<string, unknown>>;
  }> = [
    { name: 'checklist', items: snapshot.checklist as unknown as Array<Record<string, unknown>> },
    { name: 'swipe_notes', items: snapshot.swipeNotes as unknown as Array<Record<string, unknown>> },
    { name: 'kanban_tasks', items: snapshot.kanbanTasks as unknown as Array<Record<string, unknown>> },
    { name: 'sops', items: snapshot.sops as unknown as Array<Record<string, unknown>> },
    { name: 'clients', items: snapshot.clients as unknown as Array<Record<string, unknown>> },
    { name: 'templates', items: snapshot.templates as unknown as Array<Record<string, unknown>> },
  ];

  let syncedCount = 0;

  for (const col of collections) {
    const colPath = `users/${uid}/${col.name}`;
    let existingIds = new Set<string>();

    try {
      const q = query(collection(db, colPath), where('ownerId', '==', uid));
      const snap = await getDocs(q);
      existingIds = new Set(snap.docs.map((d) => d.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }

    for (const rawItem of col.items) {
      const docId = sanitizeId(String(rawItem.id || ''));
      const docPath = `${colPath}/${docId}`;
      const docRef = doc(db, colPath, docId);
      const isCreate = !existingIds.has(docId);

      try {
        if (isCreate) {
          await setDoc(docRef, toFirestorePayload(col.name, uid, rawItem, true));
        } else {
          await updateDoc(docRef, toFirestorePayload(col.name, uid, rawItem, false));
        }
        syncedCount += 1;
      } catch (error) {
        handleFirestoreError(
          error,
          isCreate ? OperationType.CREATE : OperationType.UPDATE,
          docPath
        );
      }
    }
  }

  return { syncedCount };
}

export async function upsertSingleCloudItem(
  uid: string,
  col: CloudCollectionName,
  item: Record<string, unknown>,
  isNew: boolean
): Promise<void> {
  const docId = sanitizeId(String(item.id || ''));
  const colPath = `users/${uid}/${col}`;
  const docPath = `${colPath}/${docId}`;
  const docRef = doc(db, colPath, docId);

  try {
    if (isNew) {
      await setDoc(docRef, toFirestorePayload(col, uid, item, true));
    } else {
      try {
        await updateDoc(docRef, toFirestorePayload(col, uid, item, false));
      } catch {
        await setDoc(docRef, toFirestorePayload(col, uid, item, true));
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, docPath);
  }
}

export async function deleteSingleCloudItem(
  uid: string,
  col: CloudCollectionName,
  id: string
): Promise<void> {
  const docId = sanitizeId(id);
  const docPath = `users/${uid}/${col}/${docId}`;
  try {
    await deleteDoc(doc(db, `users/${uid}/${col}`, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface CloudListeners {
  onChecklist: (items: ChecklistItem[]) => void;
  onSwipeNotes: (notes: SwipeNote[]) => void;
  onKanbanTasks: (tasks: KanbanTask[]) => void;
  onSops: (sops: SopChecklist[]) => void;
  onClients: (clients: ClientVaultItem[]) => void;
  onTemplates: (templates: TemplateSnippet[]) => void;
  onError: (message: string) => void;
}

export function subscribeToCloudWorkspace(
  uid: string,
  callbacks: CloudListeners
): () => void {
  const unsubs: Unsubscribe[] = [];

  const listen = <T>(
    col: CloudCollectionName,
    mapper: (id: string, data: Record<string, unknown>) => T,
    deliver: (rows: T[]) => void
  ) => {
    const colPath = `users/${uid}/${col}`;
    const q = query(collection(db, colPath), where('ownerId', '==', uid));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) return;
        const rows = snapshot.docs
          .map((d) => mapper(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => {
            const ta = (a as { createdAt?: number }).createdAt || 0;
            const tb = (b as { createdAt?: number }).createdAt || 0;
            return tb - ta;
          });
        deliver(rows);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, colPath);
        } catch (wrapped) {
          callbacks.onError(
            wrapped instanceof Error ? wrapped.message : 'Cloud listener error'
          );
        }
      }
    );
    unsubs.push(unsub);
  };

  listen<ChecklistItem>(
    'checklist',
    (id, d) => ({
      id,
      title: String(d.title || ''),
      description: String(d.description || ''),
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      finalDecision: String(d.finalDecision || ''),
      completed: Boolean(d.completed),
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onChecklist
  );

  listen<SwipeNote>(
    'swipe_notes',
    (id, d) => ({
      id,
      text: String(d.text || ''),
      sourceUrl: String(d.sourceUrl || ''),
      tags: Array.isArray(d.tags) ? d.tags.map(String) : [],
      imageDataUrl: d.imageDataUrl ? String(d.imageDataUrl) : undefined,
      imageName: d.imageName ? String(d.imageName) : undefined,
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onSwipeNotes
  );

  listen<KanbanTask>(
    'kanban_tasks',
    (id, d) => ({
      id,
      title: String(d.title || ''),
      notes: d.notes ? String(d.notes) : undefined,
      column: (d.column as KanbanTask['column']) || 'backlog',
      priority: (d.priority as KanbanTask['priority']) || 'medium',
      category: (d.category as KanbanTask['category']) || 'internal_agency',
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onKanbanTasks
  );

  listen<SopChecklist>(
    'sops',
    (id, d) => ({
      id,
      title: String(d.title || ''),
      category: String(d.category || ''),
      steps: Array.isArray(d.steps)
        ? d.steps.map((s) => ({
            id: String((s as { id?: string }).id || ''),
            text: String((s as { text?: string }).text || ''),
            done: Boolean((s as { done?: boolean }).done),
          }))
        : [],
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onSops
  );

  listen<ClientVaultItem>(
    'clients',
    (id, d) => ({
      id,
      restaurantName: String(d.restaurantName || ''),
      contactName: String(d.contactName || ''),
      status: (d.status as ClientVaultItem['status']) || 'active',
      brandColors: String(d.brandColors || ''),
      menuPdfUrl: String(d.menuPdfUrl || ''),
      domainNotes: String(d.domainNotes || ''),
      deliveryLinks: String(d.deliveryLinks || ''),
      liveUrl: String(d.liveUrl || ''),
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onClients
  );

  listen<TemplateSnippet>(
    'templates',
    (id, d) => ({
      id,
      title: String(d.title || ''),
      category: (d.category as TemplateSnippet['category']) || 'other',
      content: String(d.content || ''),
      createdAt: toEpochMs(d.createdAt),
    }),
    callbacks.onTemplates
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function syncWorkspaceToServerApi(
  snapshot: WorkspaceSnapshot
): Promise<{ updatedAt: number }> {
  const res = await fetch('/api/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    updatedAt?: number;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Failed to sync to workspace API.');
  }
  return { updatedAt: data.updatedAt || Date.now() };
}

export async function fetchWorkspaceFromServerApi(): Promise<WorkspaceSnapshot | null> {
  const res = await fetch('/api/workspace');
  if (!res.ok) return null;
  const payload = (await res.json().catch(() => ({}))) as {
    empty?: boolean;
    data?: WorkspaceSnapshot | null;
  };
  if (payload.empty || !payload.data) return null;
  return payload.data;
}

export function downloadJsonBackup(snapshot: WorkspaceSnapshot): void {
  const exportData: WorkspaceSnapshot = {
    ...snapshot,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ridge-command-center-backup-${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
