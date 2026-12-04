import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, '.ridge-data');
const WORKSPACE_FILE = path.join(DATA_DIR, 'workspace.json');

interface WorkspacePayload {
  checklist?: unknown[];
  swipeNotes?: unknown[];
  kanbanTasks?: unknown[];
  sops?: unknown[];
  clients?: unknown[];
  templates?: unknown[];
  updatedAt?: number;
}

function readWorkspaceFile(): WorkspacePayload | null {
  try {
    if (!fs.existsSync(WORKSPACE_FILE)) {
      return null;
    }
    const raw = fs.readFileSync(WORKSPACE_FILE, 'utf-8');
    return JSON.parse(raw) as WorkspacePayload;
  } catch {
    return null;
  }
}

function writeWorkspaceFile(payload: WorkspacePayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${WORKSPACE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpFile, WORKSPACE_FILE);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/workspace', (_req: Request, res: Response) => {
    const data = readWorkspaceFile();
    if (!data) {
      res.json({ empty: true, data: null });
      return;
    }
    res.json({ empty: false, data });
  });

  app.post('/api/workspace', (req: Request, res: Response) => {
    const body = req.body as WorkspacePayload;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid workspace payload.' });
      return;
    }

    const sanitized: WorkspacePayload = {
      checklist: Array.isArray(body.checklist) ? body.checklist : [],
      swipeNotes: Array.isArray(body.swipeNotes) ? body.swipeNotes : [],
      kanbanTasks: Array.isArray(body.kanbanTasks) ? body.kanbanTasks : [],
      sops: Array.isArray(body.sops) ? body.sops : [],
      clients: Array.isArray(body.clients) ? body.clients : [],
      templates: Array.isArray(body.templates) ? body.templates : [],
      updatedAt: Date.now(),
    };

    try {
      writeWorkspaceFile(sanitized);
      res.json({ ok: true, updatedAt: sanitized.updatedAt });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save workspace data.';
      res.status(500).json({ error: msg });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ridge Command Center server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Ridge Command Center server:', err);
  process.exit(1);
});
