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

const ALLOWED_DOWNLOAD_HOSTS = ['replicate.delivery', 'pbxt.replicate.com'];

function resolveApiKey(req: Request): string {
  const headerKey = req.header('x-replicate-api-key');
  if (headerKey && headerKey.trim().length > 0) {
    return headerKey.trim();
  }
  return process.env.REPLICATE_API_TOKEN?.trim() || '';
}

function isAllowedDownloadHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return ALLOWED_DOWNLOAD_HOSTS.some(
    (allowed) => normalized === allowed || normalized.endsWith(`.${allowed}`)
  );
}

function mapReplicateError(status: number, detail?: string): string {
  if (status === 401) {
    return detail || 'Invalid Replicate API key. Check your token in API Settings.';
  }
  if (status === 402) {
    return detail || 'Replicate billing limit reached or insufficient credits on this account.';
  }
  if (status === 422) {
    return detail || 'Replicate rejected the image payload. Try a smaller PNG or JPG image.';
  }
  if (status === 429) {
    return detail || 'Replicate rate limit exceeded. Wait a moment and try again.';
  }
  return detail || `Replicate API request failed with status ${status}.`;
}

async function startServer(): Promise<void> {
  const app = express();

  // Support base64 PNG/JPG payloads up to 25MB
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/verify-key', async (req: Request, res: Response) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      res.status(400).json({ valid: false, error: 'Please enter a Replicate API key.' });
      return;
    }

    try {
      const response = await fetch('https://api.replicate.com/v1/account', {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as { detail?: string };
        res.status(response.status).json({
          valid: false,
          error: mapReplicateError(response.status, errData.detail),
        });
        return;
      }

      const account = (await response.json()) as { username?: string; name?: string; type?: string };
      res.json({
        valid: true,
        username: account.username || account.name || 'Replicate Account',
        type: account.type || 'user',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Network error reaching Replicate.';
      res.status(502).json({ valid: false, error: message });
    }
  });

  app.post('/api/upscale', async (req: Request, res: Response) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      res.status(401).json({
        error: 'No Replicate API key provided. Add your key in API Settings or switch to Demo Mode.',
      });
      return;
    }

    const body = req.body as {
      image?: string;
      scale?: number;
      faceEnhance?: boolean;
    };

    if (!body?.image || typeof body.image !== 'string') {
      res.status(400).json({ error: 'Missing image payload.' });
      return;
    }

    const isDataUri = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(body.image);
    const isHttpsUrl = /^https:\/\//i.test(body.image);
    if (!isDataUri && !isHttpsUrl) {
      res.status(400).json({ error: 'Invalid image format. Only PNG and JPG images are supported.' });
      return;
    }

    const scale = body.scale === 2 ? 2 : 4;
    const faceEnhance = Boolean(body.faceEnhance);

    try {
      const replicateRes = await fetch(
        'https://api.replicate.com/v1/models/nightmareai/real-esrgan/predictions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            Prefer: 'wait=10',
          },
          body: JSON.stringify({
            input: {
              image: body.image,
              scale,
              face_enhance: faceEnhance,
            },
          }),
        }
      );

      const data = (await replicateRes.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        output?: string | string[];
        error?: string;
        detail?: string;
        metrics?: { predict_time?: number };
      };

      if (!replicateRes.ok) {
        res.status(replicateRes.status).json({
          error: mapReplicateError(replicateRes.status, data.detail || data.error),
        });
        return;
      }

      res.json({
        id: data.id,
        status: data.status,
        output: Array.isArray(data.output) ? data.output[0] : data.output,
        error: data.error,
        metrics: data.metrics,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to connect to Replicate API.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/predictions/:id', async (req: Request, res: Response) => {
    const apiKey = resolveApiKey(req);
    if (!apiKey) {
      res.status(401).json({ error: 'Missing Replicate API key.' });
      return;
    }

    const { id } = req.params;
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid prediction ID.' });
      return;
    }

    try {
      const replicateRes = await fetch(`https://api.replicate.com/v1/predictions/${id}`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      const data = (await replicateRes.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        output?: string | string[];
        error?: string;
        detail?: string;
        metrics?: { predict_time?: number };
      };

      if (!replicateRes.ok) {
        res.status(replicateRes.status).json({
          error: mapReplicateError(replicateRes.status, data.detail || data.error),
        });
        return;
      }

      res.json({
        id: data.id,
        status: data.status,
        output: Array.isArray(data.output) ? data.output[0] : data.output,
        error: data.error,
        metrics: data.metrics,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to poll Replicate prediction status.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/download', async (req: Request, res: Response) => {
    const rawUrl = req.query.url;
    const rawName = req.query.filename;

    if (typeof rawUrl !== 'string' || !rawUrl) {
      res.status(400).json({ error: 'Missing download URL.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Malformed download URL.' });
      return;
    }

    if (parsed.protocol !== 'https:' || !isAllowedDownloadHost(parsed.hostname)) {
      res.status(403).json({ error: 'Download host is not permitted.' });
      return;
    }

    const safeName =
      typeof rawName === 'string' && rawName.trim()
        ? rawName.replace(/[^a-zA-Z0-9._-]/g, '_')
        : 'pixelboost-4k.png';

    try {
      const upstream = await fetch(parsed.toString());
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Failed to retrieve upscaled image file.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/png';
      const arrayBuffer = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.send(Buffer.from(arrayBuffer));
    } catch {
      res.status(502).json({ error: 'Error downloading image from remote storage.' });
    }
  });

  app.post(
    '/api/crm/send-evidence',
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/jpg', 'application/octet-stream'],
      limit: '25mb',
    }),
    async (req: Request, res: Response) => {
      const rawBaseUrl = req.header('x-crm-base-url')?.trim() || '';
      const secretToken = req.header('x-crm-secret-token')?.trim() || '';
      const leadId = req.header('x-lead-id')?.trim() || '';
      const rawFilename = req.header('x-filename')?.trim() || 'evidence-4k.jpg';
      const mimeType = req.header('x-mime-type')?.trim() || 'image/jpeg';

      if (!rawBaseUrl) {
        res.status(400).json({ error: 'Missing CRM Base URL. Configure it in API Settings.' });
        return;
      }

      if (!leadId || !/^[a-zA-Z0-9._-]+$/.test(leadId)) {
        res.status(400).json({ error: 'Please enter a valid Lead ID (e.g., IG-5, CM-12).' });
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(rawBaseUrl);
      } catch {
        res.status(400).json({ error: 'Invalid CRM Base URL format.' });
        return;
      }

      if (parsedUrl.protocol !== 'https:') {
        res.status(400).json({ error: 'CRM Base URL must start with https://' });
        return;
      }

      const host = parsedUrl.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '0.0.0.0' ||
        host === '::1' ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        res.status(403).json({ error: 'Private or loopback CRM hosts are not permitted.' });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Missing upscaled image file payload.' });
        return;
      }

      const cleanBase = parsedUrl.origin + parsedUrl.pathname.replace(/\/+$/, '');
      const targetUrl = `${cleanBase}/api/leads/${encodeURIComponent(leadId)}/evidence`;
      const safeFilename = rawFilename.replace(/[^a-zA-Z0-9._-]/g, '_');

      try {
        const form = new FormData();
        const fileBlob = new Blob([new Uint8Array(req.body)], { type: mimeType });
        form.append('file', fileBlob, safeFilename);

        const headers: Record<string, string> = {};
        if (secretToken) {
          headers.Authorization = `Bearer ${secretToken}`;
        }

        const upstream = await fetch(targetUrl, {
          method: 'POST',
          headers,
          body: form,
        });

        const text = await upstream.text().catch(() => '');
        let parsedJson: { error?: string; message?: string; detail?: string } | null = null;
        try {
          parsedJson = text ? JSON.parse(text) : null;
        } catch {
          parsedJson = null;
        }

        if (!upstream.ok) {
          const msg =
            parsedJson?.error ||
            parsedJson?.message ||
            parsedJson?.detail ||
            (text && text.length < 300 ? text : '') ||
            `CRM server returned HTTP ${upstream.status}.`;
          res.status(upstream.status).json({ error: msg });
          return;
        }

        res.json({
          ok: true,
          leadId,
          status: upstream.status,
          data: parsedJson ?? { raw: text },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to reach CRM server.';
        res.status(502).json({ error: message });
      }
    }
  );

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
    console.log(`PixelBoost server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PixelBoost server:', err);
  process.exit(1);
});
