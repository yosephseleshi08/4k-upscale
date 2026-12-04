import type { WorkspaceSnapshot } from '../types/workspace';

export interface CrmSyncConfig {
  baseUrl: string;
  secretToken: string;
}

export function normalizeCrmBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function buildCrmDataEndpoint(baseUrl: string): string {
  const normalized = normalizeCrmBaseUrl(baseUrl);
  if (!normalized) {
    throw new Error('CRM Base URL is required.');
  }
  return `${normalized}/api/command-center/data`;
}

export async function fetchWorkspaceFromCrm(
  config: CrmSyncConfig
): Promise<WorkspaceSnapshot> {
  const token = config.secretToken.trim();
  if (!token) {
    throw new Error('CRM Secret Token is required.');
  }

  const endpoint = buildCrmDataEndpoint(config.baseUrl);
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(
      `CRM GET failed (${res.status} ${res.statusText})${errBody ? `: ${errBody.slice(0, 140)}` : ''}`
    );
  }

  const json = (await res.json().catch(() => null)) as
    | WorkspaceSnapshot
    | { data?: WorkspaceSnapshot }
    | null;

  if (!json || typeof json !== 'object') {
    throw new Error('CRM returned an empty or invalid JSON response.');
  }

  const payload =
    'data' in json && json.data && typeof json.data === 'object'
      ? json.data
      : (json as WorkspaceSnapshot);

  return {
    checklist: Array.isArray(payload.checklist) ? payload.checklist : [],
    swipeNotes: Array.isArray(payload.swipeNotes) ? payload.swipeNotes : [],
    kanbanTasks: Array.isArray(payload.kanbanTasks) ? payload.kanbanTasks : [],
    sops: Array.isArray(payload.sops) ? payload.sops : [],
    clients: Array.isArray(payload.clients) ? payload.clients : [],
    templates: Array.isArray(payload.templates) ? payload.templates : [],
    exportedAt: payload.exportedAt,
  };
}

export async function pushWorkspaceToCrm(
  config: CrmSyncConfig,
  snapshot: WorkspaceSnapshot
): Promise<{ updatedAt: number }> {
  const token = config.secretToken.trim();
  if (!token) {
    throw new Error('CRM Secret Token is required.');
  }

  const endpoint = buildCrmDataEndpoint(config.baseUrl);
  const payload: WorkspaceSnapshot = {
    ...snapshot,
    exportedAt: new Date().toISOString(),
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(
      `CRM POST failed (${res.status} ${res.statusText})${errBody ? `: ${errBody.slice(0, 140)}` : ''}`
    );
  }

  return { updatedAt: Date.now() };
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
    throw new Error(data.error || 'Failed to sync to local server API.');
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
