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
