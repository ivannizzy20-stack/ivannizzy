import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_ADMIN_EMAIL = 'ivannizzy20@gmail.com';
const MAX_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB
const MAX_CHUNK_BYTES = 6 * 1024 * 1024; // 6 MB per HTTP chunk (Cloud Run safe)

const ALLOWED_VIDEO_MIME_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

const EXT_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

const UPLOADS_ROOT = path.resolve(__dirname, 'uploads');
const PROMO_DIR = path.resolve(UPLOADS_ROOT, 'promo');
const TMP_DIR = path.resolve(UPLOADS_ROOT, 'tmp');

fs.mkdirSync(PROMO_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf-8');
  const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  if (!parsed.projectId || !parsed.firestoreDatabaseId) {
    throw new Error('Invalid firebase-applet-config.json');
  }
  return {
    projectId: parsed.projectId,
    firestoreDatabaseId: parsed.firestoreDatabaseId,
  };
}

const FIREBASE_CFG = loadFirebaseConfig();

// Google public certificate cache for Firebase ID Token RS256 verification
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase token verification certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const text = Buffer.from(padded, 'base64').toString('utf-8');
  return JSON.parse(text) as T;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigNormalized = sigB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigBuf = Buffer.from(sigNormalized, 'base64');
  const validSig = verifier.verify(certPem, sigBuf);
  if (!validSig) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_CFG.projectId}`;
  if (
    payload.aud !== FIREBASE_CFG.projectId ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    payload.sub.length > 128 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw new Error('Token claims validation failed');
  }

  return {
    uid: payload.sub,
    email: (payload.email || '').trim().toLowerCase(),
    emailVerified: payload.email_verified === true,
  };
}

async function requireAdminAuth(req: Request): Promise<VerifiedFirebaseToken> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHORIZED');
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    throw new Error('UNAUTHORIZED');
  }

  const decoded = await verifyFirebaseIdToken(idToken);
  if (!decoded.emailVerified || !decoded.email) {
    throw new Error('FORBIDDEN');
  }

  if (decoded.email === PRIMARY_ADMIN_EMAIL) {
    return decoded;
  }

  // Verify additional admin strictly against Firestore /admin_config/settings using caller's verified JWT
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents/admin_config/settings`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (!resp.ok) {
    throw new Error('FORBIDDEN');
  }

  const docJson = (await resp.json()) as {
    fields?: {
      secondAdminEmail?: { stringValue?: string };
      additionalAdminEmails?: {
        arrayValue?: { values?: Array<{ stringValue?: string }> };
      };
    };
  };
  const configuredSecond = (docJson.fields?.secondAdminEmail?.stringValue || '')
    .trim()
    .toLowerCase();
  const configuredAdditional = (
    docJson.fields?.additionalAdminEmails?.arrayValue?.values || []
  )
    .map((v) => (v.stringValue || '').trim().toLowerCase())
    .filter(Boolean);

  const isAuthorizedAdmin =
    (configuredSecond !== '' && configuredSecond === decoded.email) ||
    configuredAdditional.includes(decoded.email);

  if (!isAuthorizedAdmin) {
    throw new Error('FORBIDDEN');
  }

  return decoded;
}

interface UploadSession {
  uploadId: string;
  uid: string;
  mimeType: string;
  ext: string;
  fileSize: number;
  chunkSize: number;
  totalChunks: number;
  tempPath: string;
  receivedChunks: Set<number>;
  createdAt: number;
}

const activeUploads = new Map<string, UploadSession>();

function cleanupExpiredUploads() {
  const cutoff = Date.now() - 30 * 60 * 1000;
  for (const [id, session] of activeUploads.entries()) {
    if (session.createdAt < cutoff) {
      activeUploads.delete(id);
      fs.promises.unlink(session.tempPath).catch(() => undefined);
    }
  }
}

function resolveSafePromoFile(filename: string): string | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename) || filename.length > 80) {
    return null;
  }
  const resolved = path.resolve(PROMO_DIR, filename);
  if (!resolved.startsWith(PROMO_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Initialize chunked video upload (supports up to 250 MB)
  app.post(
    '/api/promo-video/upload/init',
    express.json({ limit: '16kb' }),
    async (req: Request, res: Response) => {
      try {
        const admin = await requireAdminAuth(req);
        cleanupExpiredUploads();

        const { fileSize, totalChunks, mimeType, chunkSize } = req.body as {
          fileSize?: number;
          totalChunks?: number;
          mimeType?: string;
          chunkSize?: number;
        };

        if (
          typeof mimeType !== 'string' ||
          !(mimeType in ALLOWED_VIDEO_MIME_EXT)
        ) {
          res.status(400).json({
            error: 'Formato de vídeo não suportado. Use MP4, WebM ou MOV.',
          });
          return;
        }

        if (
          typeof fileSize !== 'number' ||
          !Number.isInteger(fileSize) ||
          fileSize <= 0 ||
          fileSize > MAX_VIDEO_BYTES
        ) {
          res.status(400).json({
            error: 'O vídeo deve ter entre 1 byte e 250 MB.',
          });
          return;
        }

        if (
          typeof chunkSize !== 'number' ||
          !Number.isInteger(chunkSize) ||
          chunkSize <= 0 ||
          chunkSize > MAX_CHUNK_BYTES
        ) {
          res.status(400).json({ error: 'Tamanho de bloco inválido.' });
          return;
        }

        const expectedChunks = Math.ceil(fileSize / chunkSize);
        if (
          typeof totalChunks !== 'number' ||
          !Number.isInteger(totalChunks) ||
          totalChunks !== expectedChunks ||
          totalChunks < 1 ||
          totalChunks > 128
        ) {
          res.status(400).json({ error: 'Contagem de blocos inválida.' });
          return;
        }

        const uploadId = crypto.randomUUID();
        const ext = ALLOWED_VIDEO_MIME_EXT[mimeType];
        const tempPath = path.resolve(TMP_DIR, `${uploadId}.part`);
        if (!tempPath.startsWith(TMP_DIR + path.sep)) {
          res.status(400).json({ error: 'Caminho inválido.' });
          return;
        }

        await fs.promises.writeFile(tempPath, Buffer.alloc(0));

        activeUploads.set(uploadId, {
          uploadId,
          uid: admin.uid,
          mimeType,
          ext,
          fileSize,
          chunkSize,
          totalChunks,
          tempPath,
          receivedChunks: new Set<number>(),
          createdAt: Date.now(),
        });

        res.json({ uploadId });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'UNAUTHORIZED') {
          res.status(401).json({ error: 'Sessão expirada ou ausente.' });
          return;
        }
        if (msg === 'FORBIDDEN') {
          res.status(403).json({
            error: 'Acesso negado: apenas administradores autorizados.',
          });
          return;
        }
        res.status(500).json({ error: 'Erro ao iniciar envio do vídeo.' });
      }
    }
  );

  // 2. Receive a single binary chunk (up to 6 MB per HTTP call)
  app.post(
    '/api/promo-video/upload/chunk',
    express.raw({ type: 'application/octet-stream', limit: '6mb' }),
    async (req: Request, res: Response) => {
      try {
        const admin = await requireAdminAuth(req);
        const uploadId = String(req.headers['x-upload-id'] || '');
        const chunkIndexRaw = String(req.headers['x-chunk-index'] || '');
        const chunkIndex = Number(chunkIndexRaw);

        if (!/^[a-f0-9-]+$/i.test(uploadId)) {
          res.status(400).json({ error: 'ID de envio inválido.' });
          return;
        }

        const session = activeUploads.get(uploadId);
        if (!session || session.uid !== admin.uid) {
          res.status(404).json({ error: 'Sessão de envio não encontrada.' });
          return;
        }

        if (
          !Number.isInteger(chunkIndex) ||
          chunkIndex < 0 ||
          chunkIndex >= session.totalChunks
        ) {
          res.status(400).json({ error: 'Índice de bloco inválido.' });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Bloco vazio.' });
          return;
        }

        if (req.body.length > session.chunkSize) {
          res.status(400).json({ error: 'Bloco excede o limite.' });
          return;
        }

        const handle = await fs.promises.open(session.tempPath, 'r+');
        try {
          await handle.write(
            req.body,
            0,
            req.body.length,
            chunkIndex * session.chunkSize
          );
        } finally {
          await handle.close();
        }

        session.receivedChunks.add(chunkIndex);
        res.json({
          received: session.receivedChunks.size,
          totalChunks: session.totalChunks,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'UNAUTHORIZED') {
          res.status(401).json({ error: 'Sessão expirada ou ausente.' });
          return;
        }
        if (msg === 'FORBIDDEN') {
          res.status(403).json({
            error: 'Acesso negado: apenas administradores autorizados.',
          });
          return;
        }
        res.status(500).json({ error: 'Falha ao gravar parte do vídeo.' });
      }
    }
  );

  // 3. Finalize chunked upload & replace active promotional video file
  app.post(
    '/api/promo-video/upload/complete',
    express.json({ limit: '16kb' }),
    async (req: Request, res: Response) => {
      try {
        const admin = await requireAdminAuth(req);
        const { uploadId } = req.body as { uploadId?: string };

        if (typeof uploadId !== 'string' || !/^[a-f0-9-]+$/i.test(uploadId)) {
          res.status(400).json({ error: 'ID de envio inválido.' });
          return;
        }

        const session = activeUploads.get(uploadId);
        if (!session || session.uid !== admin.uid) {
          res.status(404).json({ error: 'Sessão de envio não encontrada.' });
          return;
        }

        if (session.receivedChunks.size !== session.totalChunks) {
          res.status(400).json({
            error: 'Nem todas as partes do vídeo foram enviadas.',
          });
          return;
        }

        const stat = await fs.promises.stat(session.tempPath);
        if (stat.size !== session.fileSize) {
          res.status(400).json({
            error: 'Tamanho final do vídeo não confere com o arquivo original.',
          });
          return;
        }

        const filename = `promo_${Date.now().toString(36)}_${uploadId.slice(0, 8)}.${session.ext}`;
        const finalPath = resolveSafePromoFile(filename);
        if (!finalPath) {
          res.status(400).json({ error: 'Nome de arquivo inválido.' });
          return;
        }

        const existingFiles = await fs.promises.readdir(PROMO_DIR);
        for (const existing of existingFiles) {
          const safeOld = resolveSafePromoFile(existing);
          if (safeOld) {
            await fs.promises.unlink(safeOld).catch(() => undefined);
          }
        }

        await fs.promises.rename(session.tempPath, finalPath);
        activeUploads.delete(uploadId);

        res.json({
          url: `/api/promo-video/stream/${filename}`,
          mimeType: session.mimeType,
          sizeBytes: stat.size,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'UNAUTHORIZED') {
          res.status(401).json({ error: 'Sessão expirada ou ausente.' });
          return;
        }
        if (msg === 'FORBIDDEN') {
          res.status(403).json({
            error: 'Acesso negado: apenas administradores autorizados.',
          });
          return;
        }
        res.status(500).json({ error: 'Erro ao finalizar vídeo.' });
      }
    }
  );

  // 4. Delete uploaded video file (admin-only)
  app.delete(
    '/api/promo-video/file/:filename',
    async (req: Request, res: Response) => {
      try {
        await requireAdminAuth(req);
        const safePath = resolveSafePromoFile(String(req.params.filename || ''));
        if (!safePath) {
          res.status(400).json({ error: 'Arquivo inválido.' });
          return;
        }
        await fs.promises.unlink(safePath).catch(() => undefined);
        res.json({ deleted: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'UNAUTHORIZED') {
          res.status(401).json({ error: 'Sessão expirada ou ausente.' });
          return;
        }
        if (msg === 'FORBIDDEN') {
          res.status(403).json({ error: 'Acesso negado.' });
          return;
        }
        res.status(500).json({ error: 'Erro ao remover vídeo.' });
      }
    }
  );

  // 5. Public video streaming with HTTP Range support for smooth 100MB+ seeking
  app.get('/api/promo-video/stream/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const safePath = resolveSafePromoFile(filename);
    if (!safePath) {
      res.status(400).send('Invalid filename');
      return;
    }

    try {
      const stat = await fs.promises.stat(safePath);
      const fileSize = stat.size;
      const ext = path.extname(filename).toLowerCase();
      const contentType = EXT_TO_MIME[ext] || 'video/mp4';
      const range = req.headers.range;

      if (range) {
        const match = range.match(/^bytes=(\d*)-(\d*)$/);
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }

        const start = match[1] ? parseInt(match[1], 10) : 0;
        const requestedEnd = match[2]
          ? parseInt(match[2], 10)
          : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
        const end = Math.min(requestedEnd, fileSize - 1);

        if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
          return;
        }

        const chunkLength = end - start + 1;
        res.status(206).set({
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(chunkLength),
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=3600',
        });

        fs.createReadStream(safePath, { start, end }).pipe(res);
        return;
      }

      res.status(200).set({
        'Accept-Ranges': 'bytes',
        'Content-Length': String(fileSize),
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      });
      fs.createReadStream(safePath).pipe(res);
    } catch {
      res.status(404).send('Video not found');
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
