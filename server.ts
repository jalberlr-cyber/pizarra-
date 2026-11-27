import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import os from 'os';
import dns from 'dns';
import zlib from 'zlib';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { store, BOARD_TEMPLATES, AuthError } from './src/server/store.ts';
import { INVALID_CREDENTIALS_MESSAGE } from './src/utils/passwordValidation.ts';
import {
  initDatabaseSync,
  persistUserToDb,
  deleteUserFromDb,
  persistBoardToDb,
  deleteBoardFromDb,
  persistPostToDb,
  deletePostFromDb,
  persistCommentToDb,
  deleteCommentFromDb,
  persistMaterialToDb,
  deleteMaterialFromDb,
  fetchAllBoardsFromDb,
  fetchBoardByCodeFromDb,
  fetchBoardByIdFromDb,
  fetchPostsByBoardFromDb,
  fetchPostByIdFromDb,
  fetchPostsByIdsFromDb,
  fetchPostManifestByBoardFromDb
} from './src/db/sync.ts';
import { generateEvaluationRubric, chatWithBrujulaDelSaber } from './src/server/gemini.ts';
import {
  initRealtimeServer,
  broadcastNotification,
  broadcastNotifications,
  updateUnreadCountForUser,
  broadcastBoardEvent
} from './src/server/realtime.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getPort(): number {
  const portArg = process.argv.indexOf('--port');
  if (portArg !== -1 && process.argv[portArg + 1]) {
    return parseInt(process.argv[portArg + 1], 10);
  }
  // If PORT is 8080, it's reserved for the container ingress/nginx proxy, app must bind to 3000
  if (process.env.PORT && process.env.PORT !== '8080') {
    return parseInt(process.env.PORT, 10);
  }
  return 3000;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = getPort();

  // Initialize Realtime WebSocket and SSE server
  initRealtimeServer(httpServer, app);

  app.use(express.json({ limit: '60mb' }));
  app.use(express.urlencoded({ extended: true, limit: '60mb' }));

  // Lightweight gzip compression for JSON API responses > 1 KB (skips SSE/binary streams)
  app.use('/api', (req, res, next) => {
    if (req.path.includes('stream') || req.path.includes('events') || req.path.startsWith('/media/')) {
      return next();
    }
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip')) {
      return next();
    }
    const origJson = res.json.bind(res);
    res.json = (body: any) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (jsonStr.length < 1024) {
          return origJson(body);
        }
        const compressed = zlib.gzipSync(Buffer.from(jsonStr, 'utf-8'));
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        return res.send(compressed);
      } catch {
        return origJson(body);
      }
    };
    next();
  });

  // Serve uploaded files & binary media cache from system temp dir (keeps project workspace lightweight for GitHub sync)
  const runtimeDataDir = process.env.STORE_DATA_DIR || path.join(os.tmpdir(), 'sena-wall-data');
  const uploadsDir = path.resolve(runtimeDataDir, 'uploads');
  const mediaCacheDir = path.resolve(uploadsDir, 'cache');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  if (!fs.existsSync(mediaCacheDir)) {
    fs.mkdirSync(mediaCacheDir, { recursive: true });
  }
  const HTML_SANDBOX_CSP =
    'sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads';

  const isHtmlLikeMimeOrPath = (mime?: string, filePathOrName?: string): boolean => {
    const m = (mime || '').toLowerCase();
    const n = (filePathOrName || '').toLowerCase();
    return (
      m.includes('text/html') ||
      m.includes('application/xhtml') ||
      /\.html?$/i.test(n) ||
      /\.xhtml$/i.test(n)
    );
  };

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      maxAge: '30d',
      immutable: true,
      setHeaders: (res, filePath) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (isHtmlLikeMimeOrPath('', filePath) || /\.svg$/i.test(filePath)) {
          res.setHeader('Content-Security-Policy', HTML_SANDBOX_CSP);
          if (/\.html?$/i.test(filePath)) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
          }
        }
      }
    })
  );

  // Helper: Replace bulky inline base64 data: URIs (> 2 KB) with cacheable binary proxy URLs
  const shortHash = (input: string): string =>
    crypto.createHash('sha1').update(input.slice(0, 512) + ':' + input.length).digest('hex').slice(0, 10);

  const extractDataUrlMime = (dataUrl?: string): string | undefined => {
    if (!dataUrl || !dataUrl.startsWith('data:')) return undefined;
    const match = dataUrl.match(/^data:([^;,]+)/i);
    return match ? match[1] : undefined;
  };

  const serializePostForClient = (post: any) => {
    if (!post) return post;
    let out = { ...post };
    if (!out.mimeType && typeof out.mediaUrl === 'string') {
      const detectedMime = extractDataUrlMime(out.mediaUrl);
      if (detectedMime) out.mimeType = detectedMime;
    }
    if (!out.mimeType && typeof out.fileName === 'string' && /\.html?$/i.test(out.fileName)) {
      out.mimeType = 'text/html';
    }
    if (typeof out.mediaUrl === 'string' && out.mediaUrl.startsWith('data:') && out.mediaUrl.length > 2048) {
      out.mediaUrl = `/api/media/${out.id}/primary?v=${shortHash(out.mediaUrl)}`;
    }
    if (typeof out.audioUrl === 'string' && out.audioUrl.startsWith('data:') && out.audioUrl.length > 2048) {
      out.audioUrl = `/api/media/${out.id}/audio?v=${shortHash(out.audioUrl)}`;
    }
    if (Array.isArray(out.imageDataUrls) && out.imageDataUrls.length > 0) {
      out.imageDataUrls = out.imageDataUrls.map((u: string, idx: number) =>
        typeof u === 'string' && u.startsWith('data:') && u.length > 2048
          ? `/api/media/${out.id}/img-${idx}?v=${shortHash(u)}`
          : u
      );
    }
    return out;
  };

  // Serve extracted binary media with permanent immutable caching so board JSON stays tiny (~15 KB)
  app.get('/api/media/:postId/:slot', async (req: Request, res: Response) => {
    const safePostId = String(req.params.postId || '').replace(/[^a-zA-Z0-9._-]/g, '');
    const safeSlot = String(req.params.slot || '').replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safePostId || !safeSlot) {
      return res.status(400).json({ error: 'Parámetros de medio inválidos' });
    }
    const v = typeof req.query.v === 'string' ? req.query.v.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const cacheMetaPath = v ? path.resolve(mediaCacheDir, `${safePostId}_${safeSlot}_${v}.json`) : '';
    const cacheBinPath = v ? path.resolve(mediaCacheDir, `${safePostId}_${safeSlot}_${v}.bin`) : '';

    if (
      cacheMetaPath &&
      cacheBinPath &&
      cacheMetaPath.startsWith(mediaCacheDir + path.sep) &&
      cacheBinPath.startsWith(mediaCacheDir + path.sep) &&
      fs.existsSync(cacheMetaPath) &&
      fs.existsSync(cacheBinPath)
    ) {
      try {
        const meta = JSON.parse(fs.readFileSync(cacheMetaPath, 'utf-8'));
        const etag = `"${safePostId}-${safeSlot}-${v}"`;
        if (req.headers['if-none-match'] === etag) {
          return res.status(304).end();
        }
        const cachedMime = meta.mime || 'application/octet-stream';
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (isHtmlLikeMimeOrPath(cachedMime) || cachedMime.toLowerCase().includes('image/svg')) {
          res.setHeader('Content-Security-Policy', HTML_SANDBOX_CSP);
          res.setHeader(
            'Content-Type',
            isHtmlLikeMimeOrPath(cachedMime) ? 'text/html; charset=utf-8' : cachedMime
          );
        } else {
          res.setHeader('Content-Type', cachedMime);
        }
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('ETag', etag);
        return res.sendFile(cacheBinPath);
      } catch {
        // fall through to regenerate cache
      }
    }

    let post = store.getPostById(safePostId);
    if (!post && process.env.SQL_HOST) {
      post = (await fetchPostByIdFromDb(safePostId).catch(() => null)) || undefined;
      if (post) store.hydrateFromDatabase({ posts: [post] });
    }
    if (!post) {
      return res.status(404).json({ error: 'Medio no encontrado' });
    }

    let dataUrl = '';
    if (safeSlot === 'primary') dataUrl = post.mediaUrl || '';
    else if (safeSlot === 'audio') dataUrl = post.audioUrl || '';
    else if (safeSlot.startsWith('img-')) {
      const idx = parseInt(safeSlot.slice(4), 10);
      if (Number.isFinite(idx) && Array.isArray(post.imageDataUrls)) {
        dataUrl = post.imageDataUrls[idx] || '';
      }
    }

    if (!dataUrl) {
      return res.status(404).json({ error: 'Recurso multimedia vacío' });
    }
    if (!dataUrl.startsWith('data:')) {
      return res.redirect(dataUrl);
    }

    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) {
      return res.status(400).json({ error: 'Formato de medio inválido' });
    }
    const header = dataUrl.slice(5, commaIndex);
    const body = dataUrl.slice(commaIndex + 1);
    const rawMime = header.split(';')[0] || post.mimeType || 'application/octet-stream';
    const isHtml = isHtmlLikeMimeOrPath(rawMime, post.fileName);
    const mime = isHtml ? 'text/html' : rawMime;
    const isBase64 = header.includes(';base64');
    const buffer = isBase64 ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body), 'utf-8');
    const hash = v || shortHash(dataUrl);
    const etag = `"${safePostId}-${safeSlot}-${hash}"`;

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    try {
      const finalBin = path.resolve(mediaCacheDir, `${safePostId}_${safeSlot}_${hash}.bin`);
      const finalMeta = path.resolve(mediaCacheDir, `${safePostId}_${safeSlot}_${hash}.json`);
      if (
        finalBin.startsWith(mediaCacheDir + path.sep) &&
        finalMeta.startsWith(mediaCacheDir + path.sep)
      ) {
        fs.writeFileSync(finalBin, buffer);
        fs.writeFileSync(finalMeta, JSON.stringify({ mime }));
      }
    } catch {
      // non-fatal if disk cache write fails
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (isHtml || mime.toLowerCase().includes('image/svg')) {
      res.setHeader('Content-Security-Policy', HTML_SANDBOX_CSP);
    }
    res.setHeader('Content-Type', isHtml ? 'text/html; charset=utf-8' : mime);
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', etag);
    res.send(buffer);
  });

  // Synchronize Cloud SQL PostgreSQL state and hydrate in-memory & disk store (bidirectional merge, zero data loss)
  let dbSynced = false;
  let dbSyncPromise: Promise<void> | null = null;
  let lastBoardsDbRefresh = 0;
  const lastBoardPostsRefreshMap = new Map<string, number>();

  const runDbSync = async (attempt = 1): Promise<void> => {
    try {
      const dbData = await initDatabaseSync({
        users: store.getRawUsers(),
        boards: store.getBoards(),
        deletedBoardIds: store.getDeletedBoardIds(),
        posts: store.getAllPosts(),
        deletedPostIds: store.getDeletedPostIds(),
        comments: store.getAllComments(),
        materials: store.getMaterials(),
        deletedMaterialIds: store.getDeletedMaterialIds()
      });
      if (dbData) {
        store.hydrateFromDatabase(dbData);
        dbSynced = true;
        const syncedAt = Date.now();
        lastBoardsDbRefresh = syncedAt;
        for (const b of store.getBoards()) {
          lastBoardPostsRefreshMap.set(b.id, syncedAt);
        }
        console.log('✅ PostgreSQL state fully hydrated into active store.');
      } else if (process.env.SQL_HOST && attempt < 4) {
        setTimeout(() => {
          dbSyncPromise = runDbSync(attempt + 1);
        }, attempt * 2500);
      }
    } catch (err) {
      console.warn(`PostgreSQL sync attempt ${attempt} deferred:`, err);
      if (process.env.SQL_HOST && attempt < 4) {
        setTimeout(() => {
          dbSyncPromise = runDbSync(attempt + 1);
        }, attempt * 2500);
      }
    }
  };

  dbSyncPromise = runDbSync(1);

  // --- API ROUTES ---

  // Health check & Database Status
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.get('/api/database/status', (_req: Request, res: Response) => {
    res.json({
      cloudsql: {
        configured: !!process.env.SQL_HOST,
        database: process.env.SQL_DB_NAME || 'postgres',
        user: process.env.SQL_USER || 'app_user',
      },
      firebase: {
        configured: true,
        project: 'watchful-furnace-g8f9p',
        auth: 'active',
        firestore: 'active',
      },
      googleWorkspace: {
        drive: true,
        docs: true,
        sheets: true,
        slides: true,
        forms: true,
        calendar: true,
        chat: true,
        picker: true,
      }
    });
  });

  // Auth / Current user
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || '';
    if (userId) {
      const user = store.getUserById(userId);
      if (user) {
        return res.json(user);
      }
    }
    res.json(store.getCurrentUser());
  });

  app.get('/api/users', (_req: Request, res: Response) => {
    res.json(store.getUsers());
  });

  // Characterization Stats
  app.get('/api/users/stats', (_req: Request, res: Response) => {
    res.json(store.getCharacterizationStats());
  });

  // Helper: persist full internal user record (including passwordHash) and any synced legacy duplicate email records
  const persistRawUsersForAuth = async (userId: string, email?: string) => {
    const rawList = email ? store.getRawUsersByEmail(email) : [];
    const byId = store.getRawUserById(userId);
    const seen = new Set<string>();
    const toPersist = [...(byId ? [byId] : []), ...rawList].filter((u) => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
    await Promise.all(
      toPersist.map((rawUser) =>
        persistUserToDb(rawUser).catch((err) =>
          console.warn('Cloud SQL persistUser warn:', err.message)
        )
      )
    );
  };

  // Create & Characterize User (Instructor or Aprendiz)
  app.post('/api/users/characterize', async (req: Request, res: Response) => {
    try {
      const user = store.characterizeUser(req.body);
      await persistRawUsersForAuth(user.id, user.email);
      res.status(201).json({
        success: true,
        user,
        message: `Usuario ${user.name} caracterizado exitosamente como ${user.userType === 'instructor' ? 'Instructor SENA' : 'Aprendiz SENA'}`
      });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo completar el registro. Verifica los datos ingresados.';
      res.status(status).json({ error: message });
    }
  });

  // Update User Characterization
  app.put('/api/users/:id/characterize', async (req: Request, res: Response) => {
    try {
      const updated = store.updateUserCharacterization(req.params.id, req.body);
      await persistRawUsersForAuth(updated.id, updated.email);
      res.json({
        success: true,
        user: updated,
        message: 'Caracterización actualizada con éxito'
      });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo actualizar el usuario. Verifica los datos ingresados.';
      res.status(status).json({ error: message });
    }
  });

  // Delete User from Gestor
  app.delete('/api/users/:id', (req: Request, res: Response) => {
    try {
      store.deleteUser(req.params.id);
      deleteUserFromDb(req.params.id).catch(err => console.warn('Cloud SQL deleteUser warn:', err.message));
      res.json({ success: true, message: 'Usuario removido del gestor' });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Error al eliminar usuario' });
    }
  });

  app.post('/api/auth/switch-user', (req: Request, res: Response) => {
    const { userId } = req.body;
    const user = store.setCurrentUser(userId);
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    res.json(user);
  });

  // Login with identifier (email/document) & password
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, email, password } = req.body || {};
    try {
      const user = store.login(identifier || email, password);
      res.json({ success: true, user, message: `Bienvenido de nuevo, ${user.name}` });
    } catch (err: any) {
      if (err instanceof AuthError && err.code === 'PASSWORD_SETUP_REQUIRED') {
        return res.status(403).json({
          success: false,
          requiresPasswordSetup: true,
          code: 'PASSWORD_SETUP_REQUIRED',
          error: err.message
        });
      }
      res.status(401).json({ error: INVALID_CREDENTIALS_MESSAGE });
    }
  });

  // Initial password setup for existing accounts without a stored password hash
  app.post('/api/auth/setup-password', async (req: Request, res: Response) => {
    const { email, documentNumber, newPassword } = req.body || {};
    try {
      const user = store.setupInitialPassword(email, documentNumber, newPassword);
      await persistRawUsersForAuth(user.id, user.email);
      res.json({
        success: true,
        user,
        message: 'Contraseña configurada con éxito. ¡Bienvenido de nuevo!'
      });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo configurar la contraseña. Verifica tus datos.';
      res.status(status).json({ error: message });
    }
  });

  // Register new account (Instructor or Aprendiz)
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const user = store.register(req.body);
      await persistRawUsersForAuth(user.id, user.email);
      res.status(201).json({ success: true, user, message: 'Cuenta creada con éxito en SENA Wall' });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo crear la cuenta. Verifica los datos ingresados.';
      res.status(status).json({ error: message });
    }
  });

  // Request Password Recovery (generates code and verification data)
  app.post('/api/auth/recover-password', (req: Request, res: Response) => {
    const { identifier } = req.body || {};
    try {
      const result = store.requestPasswordRecovery(identifier);
      res.json(result);
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 404;
      const message = err instanceof AuthError ? err.message : 'No se pudo procesar la solicitud de recuperación.';
      res.status(status).json({ error: message });
    }
  });

  // Reset Password with Verification Code
  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    const { identifier, verificationCode, newPassword } = req.body || {};
    try {
      const user = store.resetPassword(identifier, verificationCode, newPassword);
      await persistRawUsersForAuth(user.id, user.email);
      res.json({ success: true, user, message: 'Tu contraseña ha sido actualizada con éxito. Ya puedes ingresar con tu nueva clave.' });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo restablecer la contraseña. Verifica los datos.';
      res.status(status).json({ error: message });
    }
  });

  // Admin / Instructor Direct Reset Password for Apprentice
  app.post('/api/users/:id/reset-password', async (req: Request, res: Response) => {
    try {
      const { newPassword } = req.body || {};
      const result = store.adminResetUserPassword(req.params.id, newPassword);
      await persistRawUsersForAuth(result.user.id, result.user.email);
      res.json({
        success: true,
        ...result,
        message: `Contraseña actualizada exitosamente para ${result.user.name}`
      });
    } catch (err: any) {
      const status = err instanceof AuthError ? err.statusCode : 400;
      const message = err instanceof AuthError ? err.message : 'No se pudo restablecer la contraseña.';
      res.status(status).json({ error: message });
    }
  });

  // Logout
  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    store.logout();
    res.json({ success: true, message: 'Sesión cerrada correctamente' });
  });

  // Check institutional email
  app.post('/api/auth/check-institutional', (req: Request, res: Response) => {
    const { email } = req.body;
    const clean = (email || '').trim().toLowerCase();
    const isInstitutional = clean.endsWith('@sena.edu.co') || clean.endsWith('@misena.edu.co') || clean.endsWith('@soy.sena.edu.co');
    res.json({
      isInstitutional,
      domain: isInstitutional ? clean.split('@')[1] : null,
      message: isInstitutional ? 'Correo institucional SENA verificado' : 'Correo personal / externo'
    });
  });

  // Templates
  app.get('/api/templates', (_req: Request, res: Response) => {
    res.json(BOARD_TEMPLATES);
  });

  // Boards CRUD
  app.get('/api/boards', async (_req: Request, res: Response) => {
    const localBoards = store.getBoards();
    const shouldCheckBoardsDb =
      Boolean(process.env.SQL_HOST) &&
      (localBoards.length === 0 || (dbSynced && Date.now() - lastBoardsDbRefresh > 30000));

    if (shouldCheckBoardsDb) {
      try {
        if (localBoards.length === 0 && !dbSynced && dbSyncPromise) {
          await Promise.race([dbSyncPromise, new Promise(r => setTimeout(r, 1500))]);
        }
        const dbBoards = await fetchAllBoardsFromDb();
        if (dbBoards.length > 0) {
          store.hydrateFromDatabase({ boards: dbBoards });
        }
        lastBoardsDbRefresh = Date.now();
      } catch (err: any) {
        console.warn('Boards DB refresh warning:', err.message);
      }
    }
    res.json(store.getBoards());
  });

  app.post('/api/boards', async (req: Request, res: Response) => {
    try {
      const requestingUserId = (req.headers['x-user-id'] as string) || req.body.creatorId;
      const newBoard = store.createBoard(req.body, requestingUserId);
      await persistBoardToDb(newBoard);
      res.status(201).json(newBoard);
    } catch (err: any) {
      res.status(403).json({ error: err.message || 'No tienes permisos para crear tableros' });
    }
  });

  // Validate board access with access code
  app.post('/api/boards/:id/validate-access', async (req: Request, res: Response) => {
    const { code } = req.body;
    let board = store.getBoardById(req.params.id);
    if (!board && process.env.SQL_HOST) {
      board = (await fetchBoardByIdFromDb(req.params.id).catch(() => null)) || undefined;
      if (board) store.hydrateFromDatabase({ boards: [board] });
    }
    const isValid = store.validateBoardAccess(req.params.id, code);
    if (!isValid) {
      return res.status(403).json({ valid: false, error: 'Código de acceso incorrecto para este muro SENA' });
    }
    res.json({ valid: true, board: store.getBoardById(req.params.id), message: 'Código verificado con éxito' });
  });

  // Update board access code (instructor only)
  app.put('/api/boards/:id/access-code', async (req: Request, res: Response) => {
    try {
      const { newCode } = req.body;
      const updated = store.updateBoardAccessCode(req.params.id, newCode);
      await persistBoardToDb(updated);
      res.json(updated);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/boards/:id', async (req: Request, res: Response) => {
    let board = store.getBoardById(req.params.id);
    if (!board && process.env.SQL_HOST) {
      const dbBoard = await fetchBoardByIdFromDb(req.params.id).catch(() => null);
      if (dbBoard) {
        store.hydrateFromDatabase({ boards: [dbBoard] });
        board = store.getBoardById(req.params.id) || dbBoard;
      }
    }
    if (!board) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    res.json(board);
  });

  app.put('/api/boards/:id', async (req: Request, res: Response) => {
    const updated = store.updateBoard(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    await persistBoardToDb(updated);
    res.json(updated);
  });

  app.delete('/api/boards/:id', async (req: Request, res: Response) => {
    store.deleteBoard(req.params.id);
    await deleteBoardFromDb(req.params.id);
    res.json({ success: true, message: 'Tablero eliminado con éxito' });
  });

  // Join board with code
  app.post('/api/boards/join', async (req: Request, res: Response) => {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Código de acceso requerido' });
    }
    let board = store.joinBoardByCode(code);
    if (!board && process.env.SQL_HOST) {
      const dbBoard = await fetchBoardByCodeFromDb(code).catch(() => null);
      if (dbBoard && !store.getDeletedBoardIds().includes(dbBoard.id)) {
        store.hydrateFromDatabase({ boards: [dbBoard] });
        board = dbBoard;
      }
    }
    if (!board) {
      return res.status(404).json({ error: 'Código de tablero inválido o no encontrado' });
    }
    const userId = (req.headers['x-user-id'] as string) || req.body?.userId;
    if (userId) {
      store.recordBoardVisit(userId, board.id);
    }
    res.json(board);
  });

  // Record a user's visit to a board (persisted for apprentice "Mis Muros" visibility)
  app.post('/api/boards/:id/visit', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || req.body?.userId;
    if (!userId) {
      return res.status(400).json({ error: 'userId requerido' });
    }
    const visitedBoardIds = store.recordBoardVisit(userId, req.params.id);
    res.json({ success: true, visitedBoardIds });
  });

  // Accessible boards for an apprentice (boards visited + boards where apprentice uploaded evidences)
  app.get('/api/users/:id/accessible-boards', (req: Request, res: Response) => {
    res.json(store.getUserAccessibleBoardIds(req.params.id));
  });

  // Export board as CSV
  app.get('/api/boards/:id/export/csv', (req: Request, res: Response) => {
    const csvData = store.exportBoardCSV(req.params.id);
    if (!csvData) {
      return res.status(404).json({ error: 'Tablero no encontrado o sin datos' });
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="evidencias_${req.params.id}.csv"`);
    res.send(csvData);
  });

  // Firebase Storage Metrics
  app.get('/api/storage/stats', (req: Request, res: Response) => {
    const boardId = req.query.boardId as string | undefined;
    const stats = store.getStorageStats(boardId);
    res.json(stats);
  });

  app.get('/api/boards/:id/storage-stats', (req: Request, res: Response) => {
    const stats = store.getStorageStats(req.params.id);
    res.json(stats);
  });

  // Lightweight single endpoint for Teacher Panel across all boards
  app.get('/api/posts/all', (_req: Request, res: Response) => {
    res.json(store.getAllPosts().map(serializePostForClient));
  });

  // Posts CRUD (Uses fast manifest diff check + 45s TTL + lightweight media URL serialization)
  app.get('/api/boards/:id/posts', async (req: Request, res: Response) => {
    const boardId = req.params.id;
    const now = Date.now();
    const lastRefresh = lastBoardPostsRefreshMap.get(boardId) || 0;
    const localPosts = store.getPostsByBoard(boardId);
    const shouldCheckDb =
      Boolean(process.env.SQL_HOST) &&
      (localPosts.length === 0 || now - lastRefresh > 45000);

    if (shouldCheckDb) {
      try {
        if (localPosts.length === 0 && !dbSynced && dbSyncPromise) {
          await Promise.race([dbSyncPromise, new Promise((r) => setTimeout(r, 1200))]);
        }
        const manifest = await fetchPostManifestByBoardFromDb(boardId);
        if (manifest.length > 0) {
          const localMap = new Map(store.getPostsByBoard(boardId).map((p) => [p.id, p]));
          const deletedSet = new Set(store.getDeletedPostIds());
          const neededIds = manifest
            .filter((row) => {
              if (deletedSet.has(row.id)) return false;
              const local = localMap.get(row.id);
              if (!local) return true;
              const dbTime = row.updatedAt ? new Date(row.updatedAt).getTime() : 0;
              const localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
              return dbTime > localTime + 1000;
            })
            .map((row) => row.id);

          if (neededIds.length > 0) {
            const freshPosts = await fetchPostsByIdsFromDb(neededIds);
            if (freshPosts.length > 0) {
              store.hydrateFromDatabase({ posts: freshPosts });
            }
          }
        }
        lastBoardPostsRefreshMap.set(boardId, Date.now());
      } catch (err: any) {
        console.warn('Posts DB manifest refresh warning:', err.message);
      }
    }

    const posts = store.getPostsByBoard(boardId).map(serializePostForClient);
    res.json(posts);
  });

  app.post('/api/boards/:id/posts', async (req: Request, res: Response) => {
    try {
      const requestingUserId = (req.headers['x-user-id'] as string) || req.body.authorId;
      const newPost = store.createPost({ ...req.body, boardId: req.params.id }, requestingUserId);
      lastBoardPostsRefreshMap.set(req.params.id, Date.now());
      persistPostToDb(newPost).catch(err => console.warn('Cloud SQL persistPost warn:', err.message));

      // Notify board creator (instructor) in real time
      const board = store.getBoardById(req.params.id);
      if (board && board.creatorId && board.creatorId !== newPost.authorId) {
        const notif = store.createNotification({
          recipientId: board.creatorId,
          recipientRole: 'docente',
          boardId: board.id,
          boardTitle: board.title,
          postId: newPost.id,
          type: 'new_evidence',
          title: `Nueva Entrega de Evidencia: ${newPost.authorName}`,
          message: `${newPost.authorName} ha subido la evidencia "${newPost.title}" en "${board.title}".`,
          senderId: newPost.authorId,
          senderName: newPost.authorName,
          senderAvatar: newPost.authorAvatar
        });
        broadcastNotification(notif);
      }

      // Broadcast real-time post creation to everyone currently viewing this mural
      broadcastBoardEvent(req.params.id, 'post_created', newPost.id);

      res.status(201).json(serializePostForClient(newPost));
    } catch (err: any) {
      res.status(403).json({ error: err.message || 'Error al crear evidencia' });
    }
  });

  // Freeze / Unfreeze Board (SENA Wall)
  app.post('/api/boards/:id/freeze', (req: Request, res: Response) => {
    const { isFrozen, message } = req.body;
    const updated = store.toggleFreezeBoard(req.params.id, isFrozen, message);
    if (!updated) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    persistBoardToDb(updated).catch(err => console.warn('Cloud SQL persistBoard warn:', err.message));
    res.json(updated);
  });

  // Learning Materials / Videos / Guías de Aprendizaje (SENA Wall)
  app.get('/api/materials', (req: Request, res: Response) => {
    const boardId = req.query.boardId as string | undefined;
    const materials = store.getMaterials(boardId);
    res.json(materials);
  });

  app.post('/api/materials', (req: Request, res: Response) => {
    try {
      const requestingUserId = (req.headers['x-user-id'] as string) || req.body.authorId;
      const newMaterial = store.createMaterial(req.body, requestingUserId);
      persistMaterialToDb(newMaterial).catch(err => console.warn('Cloud SQL persistMaterial warn:', err.message));

      // Real-time alert to all apprentices and board participants
      if (newMaterial.boardId) {
        const typeLabel = newMaterial.type === 'guia' ? 'Nueva Guía de Aprendizaje SENA' : newMaterial.type === 'video' ? 'Nueva Video-Clase Publicada' : 'Nuevo Material Técnico Publicado';
        const notifs = store.notifyBoardParticipants(newMaterial.boardId, {
          type: 'new_guide',
          title: typeLabel,
          message: `El instructor ${newMaterial.authorName} ha publicado "${newMaterial.title}" en el muro "${newMaterial.boardTitle || 'Muro SENA'}".`,
          senderId: newMaterial.authorId,
          senderName: newMaterial.authorName,
          materialId: newMaterial.id,
          metadata: { guideType: newMaterial.type }
        }, requestingUserId);
        broadcastNotifications(notifs);
      }

      res.status(201).json(newMaterial);
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Error al registrar material' });
    }
  });

  app.delete('/api/materials/:id', (req: Request, res: Response) => {
    store.deleteMaterial(req.params.id);
    deleteMaterialFromDb(req.params.id).catch(err => console.warn('Cloud SQL deleteMaterial warn:', err.message));
    res.json({ success: true, message: 'Material pedagógico eliminado con éxito' });
  });

  app.put('/api/posts/:id', (req: Request, res: Response) => {
    const updated = store.updatePost(req.params.id, req.body);
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    lastBoardPostsRefreshMap.set(updated.boardId, Date.now());
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);
    res.json(serializePostForClient(updated));
  });

  app.delete('/api/posts/:id', (req: Request, res: Response) => {
    const existing = store.getPostById(req.params.id);
    const success = store.deletePost(req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    if (existing?.boardId) {
      lastBoardPostsRefreshMap.set(existing.boardId, Date.now());
    }
    deletePostFromDb(req.params.id).catch(err => console.warn('Cloud SQL deletePost warn:', err.message));
    if (existing?.boardId) {
      broadcastBoardEvent(existing.boardId, 'post_deleted', req.params.id);
    }
    res.json({ success: true });
  });

  // Drag and drop position or column update
  app.patch('/api/posts/:id/position', (req: Request, res: Response) => {
    const { posX, posY, columnId } = req.body;
    const updated = store.updatePost(req.params.id, { posX, posY, columnId });
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);
    res.json(serializePostForClient(updated));
  });

  // Teacher grade & feedback
  app.post('/api/posts/:id/grade', (req: Request, res: Response) => {
    const { score, maxScore, feedback, status, gradedByName, judgment, scaleType } = req.body;
    const requestingUserId = (req.headers['x-user-id'] as string) || '';
    const updated = store.gradePost(
      req.params.id,
      { score, maxScore, feedback, status, gradedByName, judgment, scaleType },
      requestingUserId
    );
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost grade warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);

    // Real-time alert directly to apprentice author
    if (updated.authorId) {
      const board = store.getBoardById(updated.boardId);
      const graderUser = requestingUserId ? store.getUserById(requestingUserId) : null;
      const instructorName = gradedByName || updated.grade?.gradedByName || graderUser?.name || 'tu instructor';
      const effectiveJudgment = updated.grade?.judgment === 'aprobado' ? 'Aprobado' : 'No Aprobado';
      const scoreText = `${updated.grade?.score || 0}/${updated.grade?.maxScore || 100}`;
      const notif = store.createNotification({
        recipientId: updated.authorId,
        recipientRole: 'estudiante',
        boardId: updated.boardId,
        boardTitle: board?.title || 'Muro SENA',
        postId: updated.id,
        type: 'feedback',
        title: `Calificación SENA: ${effectiveJudgment} (${scoreText})`,
        message: `Tu evidencia "${updated.title}" ha recibido evaluación de ${instructorName}: Juicio ${effectiveJudgment} (${scoreText} pts).`,
        senderId: requestingUserId || graderUser?.id,
        senderName: instructorName,
        metadata: {
          score: updated.grade?.score,
          maxScore: updated.grade?.maxScore || 100,
          judgment: updated.grade?.judgment,
          scaleType: updated.grade?.scaleType,
          status: updated.status,
          commentContent: feedback
        }
      });
      broadcastNotification(notif);
    }

    res.json(serializePostForClient(updated));
  });

  // Toggle Reaction (emojis)
  app.post('/api/posts/:id/reactions', (req: Request, res: Response) => {
    const { emoji } = req.body;
    if (!emoji) {
      return res.status(400).json({ error: 'Emoji requerido' });
    }
    const requestingUserId = (req.headers['x-user-id'] as string) || '';
    const updated = store.toggleReaction(req.params.id, emoji, requestingUserId);
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost reaction warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);
    res.json(serializePostForClient(updated));
  });

  // Toggle Like (from alfredang/padlet)
  app.post('/api/posts/:id/like', (req: Request, res: Response) => {
    const requestingUserId = (req.headers['x-user-id'] as string) || '';
    const updated = store.toggleLike(req.params.id, requestingUserId);
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost like warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);
    res.json(serializePostForClient(updated));
  });

  // Toggle Pin (from alfredang/padlet)
  app.post('/api/posts/:id/pin', (req: Request, res: Response) => {
    const updated = store.togglePin(req.params.id);
    if (!updated) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistPostToDb(updated).catch(err => console.warn('Cloud SQL persistPost pin warn:', err.message));
    broadcastBoardEvent(updated.boardId, 'post_updated', updated.id);
    res.json(serializePostForClient(updated));
  });

  // Set Announcement Banner (from alfredang/padlet)
  app.put('/api/boards/:id/announcement', (req: Request, res: Response) => {
    const { announcement } = req.body;
    const updated = store.setAnnouncement(req.params.id, announcement || '');
    if (!updated) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    persistBoardToDb(updated).catch(err => console.warn('Cloud SQL persistBoard announcement warn:', err.message));
    broadcastBoardEvent(updated.id, 'board_updated');
    res.json(updated);
  });

  // Sections / Columns CRUD (from alfredang/padlet)
  app.post('/api/boards/:id/sections', (req: Request, res: Response) => {
    const { title } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Título de sección requerido' });
    }
    const updated = store.addSection(req.params.id, title);
    if (!updated) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    persistBoardToDb(updated).catch(err => console.warn('Cloud SQL persistBoard section warn:', err.message));
    broadcastBoardEvent(updated.id, 'board_updated');
    res.json(updated);
  });

  app.delete('/api/boards/:id/sections/:sectionId', (req: Request, res: Response) => {
    const updated = store.deleteSection(req.params.id, req.params.sectionId);
    if (!updated) {
      return res.status(404).json({ error: 'Tablero no encontrado' });
    }
    persistBoardToDb(updated).catch(err => console.warn('Cloud SQL persistBoard deleteSection warn:', err.message));
    broadcastBoardEvent(updated.id, 'board_updated');
    res.json(updated);
  });

  // Comments
  app.get('/api/posts/:id/comments', (req: Request, res: Response) => {
    const comments = store.getCommentsByPost(req.params.id);
    res.json(comments);
  });

  app.post('/api/posts/:id/comments', (req: Request, res: Response) => {
    const { content } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'El contenido no puede estar vacío' });
    }
    const requestingUserId = (req.headers['x-user-id'] as string) || req.body.authorId;
    const newComment = store.createComment(req.params.id, content, requestingUserId, req.body);
    if (!newComment) {
      return res.status(404).json({ error: 'Publicación no encontrada' });
    }
    persistCommentToDb(newComment).catch(err => console.warn('Cloud SQL persistComment warn:', err.message));

    // Real-time notifications to post author and instructor
    const post = store.getPostById(req.params.id);
    if (post) {
      persistPostToDb(post).catch(() => {});
      broadcastBoardEvent(post.boardId, 'post_updated', post.id);
      const board = store.getBoardById(post.boardId);
      const notifs: any[] = [];

      // 1. Alert the author of the evidence if it's someone else commenting
      if (post.authorId && post.authorId !== newComment.authorId) {
        notifs.push(store.createNotification({
          recipientId: post.authorId,
          recipientRole: post.authorRole,
          boardId: post.boardId,
          boardTitle: board?.title || 'Muro SENA',
          postId: post.id,
          type: 'comment',
          title: 'Nuevo Comentario en tu Evidencia',
          message: `${newComment.authorName} ha comentado en tu entrega "${post.title}".`,
          senderId: newComment.authorId,
          senderName: newComment.authorName,
          senderAvatar: newComment.authorAvatar,
          metadata: { commentContent: newComment.content }
        }));
      }

      // 2. Alert the board instructor if it's not the instructor's own comment and not the instructor's post
      if (board && board.creatorId && board.creatorId !== newComment.authorId && board.creatorId !== post.authorId) {
        notifs.push(store.createNotification({
          recipientId: board.creatorId,
          recipientRole: 'docente',
          boardId: board.id,
          boardTitle: board.title,
          postId: post.id,
          type: 'comment',
          title: 'Nueva Interacción en tu Muro',
          message: `${newComment.authorName} comentó en la evidencia "${post.title}".`,
          senderId: newComment.authorId,
          senderName: newComment.authorName,
          senderAvatar: newComment.authorAvatar,
          metadata: { commentContent: newComment.content }
        }));
      }

      if (notifs.length > 0) {
        broadcastNotifications(notifs);
      }
    }

    res.status(201).json(newComment);
  });

  app.delete('/api/comments/:id', (req: Request, res: Response) => {
    const success = store.deleteComment(req.params.id);
    if (!success) {
      return res.status(404).json({ error: 'Comentario no encontrado' });
    }
    deleteCommentFromDb(req.params.id).catch(err => console.warn('Cloud SQL deleteComment warn:', err.message));
    res.json({ success: true });
  });

  // Real File Upload endpoint (persists base64 DataURL files directly on disk and serves via /uploads/...)
  app.post('/api/upload', (req: Request, res: Response) => {
    try {
      const { fileName, fileSize, mimeType, dataUrl } = req.body;
      const baseName = path.basename(String(fileName || 'archivo_adjunto'));
      const safeOriginal = baseName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'archivo_adjunto';
      const resolvedMime =
        /\.html?$/i.test(safeOriginal) && (!mimeType || mimeType === 'application/octet-stream')
          ? 'text/html'
          : mimeType;

      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:')) {
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          const base64Data = match[2];
          const buffer = Buffer.from(base64Data, 'base64');
          const storedName = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${safeOriginal}`;
          const targetPath = path.resolve(uploadsDir, storedName);
          if (!targetPath.startsWith(uploadsDir + path.sep)) {
            return res.status(400).json({ error: 'Nombre de archivo inválido' });
          }
          fs.writeFileSync(targetPath, buffer);
          const publicUrl = `/uploads/${storedName}`;
          return res.json({
            success: true,
            fileUrl: publicUrl,
            fileName: fileName || safeOriginal,
            fileSize: fileSize || `${(buffer.length / (1024 * 1024)).toFixed(2)} MB`,
            mimeType: resolvedMime || match[1] || 'application/octet-stream'
          });
        }
      }

      res.json({
        success: true,
        fileUrl: dataUrl || '',
        fileName: fileName || 'archivo_adjunto',
        fileSize: fileSize || '0 MB',
        mimeType: resolvedMime || 'application/octet-stream'
      });
    } catch (err: any) {
      console.error('Upload error:', err);
      res.status(500).json({ error: err.message || 'Error al procesar archivo adjunto' });
    }
  });

  // --- SAFE LINK PREVIEW & OPENGRAPH METADATA EXTRACTOR ---
  interface ServerLinkPreview {
    url: string;
    originalUrl: string;
    domain: string;
    title: string;
    description: string;
    image?: string;
    favicon?: string;
    siteName?: string;
    kind: 'image' | 'pdf' | 'youtube' | 'google_drive' | 'webpage';
    embedUrl?: string;
    embeddable: boolean;
    contentType?: string;
    blockedBySite?: boolean;
  }

  const linkPreviewCache = new Map<string, { data: ServerLinkPreview; expiresAt: number }>();

  const unwrapExternalRedirectUrl = (raw: string): string => {
    let current = (raw || '').trim();
    for (let i = 0; i < 3; i++) {
      try {
        const parsed = new URL(current);
        const host = parsed.hostname.toLowerCase();
        if (
          (host.includes('google.') && parsed.pathname === '/url') ||
          (host.includes('google.') && parsed.pathname === '/imgres')
        ) {
          const target = parsed.searchParams.get('url') || parsed.searchParams.get('q') || parsed.searchParams.get('imgurl');
          if (target && /^https?:\/\//i.test(target)) {
            current = target;
            continue;
          }
        }
        break;
      } catch {
        break;
      }
    }
    return current;
  };

  const isPrivateIpOrHost = (hostOrIp: string): boolean => {
    const h = hostOrIp.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h === '::1' ||
      h === '::' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h.startsWith('fc') ||
      h.startsWith('fd') ||
      h.startsWith('fe80')
    ) {
      return true;
    }
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (a === 10 || a === 127 || a === 0) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
    }
    return false;
  };

  const decodeHtmlEntities = (str: string): string => {
    if (!str) return '';
    return str
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = Number(dec);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
      })
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const extractMetaTag = (html: string, keys: string[]): string => {
    const metaMatches = html.match(/<meta\b[^>]*>/gi) || [];
    for (const tag of metaMatches) {
      const attrProp = (tag.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i) || [])[1]?.toLowerCase();
      if (attrProp && keys.includes(attrProp)) {
        const content = (tag.match(/content\s*=\s*["']([^"']*)["']/i) || [])[1];
        if (content && content.trim()) {
          return decodeHtmlEntities(content);
        }
      }
    }
    return '';
  };

  app.get('/api/link-preview', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).json({ error: 'URL requerida' });
    }

    const cleanUrl = unwrapExternalRedirectUrl(rawUrl);
    let parsed: URL;
    try {
      parsed = new URL(cleanUrl);
    } catch {
      return res.status(400).json({ error: 'URL inválida' });
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return res.status(400).json({ error: 'Protocolo no soportado para vista previa' });
    }

    const hostname = parsed.hostname;
    if (isPrivateIpOrHost(hostname)) {
      return res.status(400).json({ error: 'Dirección de red privada o local no permitida' });
    }

    // DNS check to block SSRF via private IP resolution
    try {
      const resolved = await dns.promises.lookup(hostname);
      if (resolved?.address && isPrivateIpOrHost(resolved.address)) {
        return res.status(400).json({ error: 'El dominio resuelve a una dirección privada no permitida' });
      }
    } catch {
      // If DNS lookup fails transiently, continue safely with fetch timeout fallback
    }

    const cached = linkPreviewCache.get(cleanUrl);
    if (cached && cached.expiresAt > Date.now()) {
      return res.json(cached.data);
    }

    const domain = hostname.replace(/^www\./i, '');
    const defaultFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

    // Fast specialization for Google Drive / YouTube
    const ytMatch = cleanUrl.match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]{11}).*/i);
    if (ytMatch && ytMatch[2]) {
      const videoId = ytMatch[2];
      let ytTitle = `Video de YouTube (${videoId})`;
      try {
        const oembedRes = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`, {
          signal: AbortSignal.timeout(3000)
        });
        if (oembedRes.ok) {
          const oembedJson: any = await oembedRes.json();
          if (oembedJson?.title) ytTitle = oembedJson.title;
        }
      } catch {
        // fallback title
      }
      const ytPreview: ServerLinkPreview = {
        url: cleanUrl,
        originalUrl: rawUrl,
        domain: 'youtube.com',
        title: ytTitle,
        description: 'Video educativo incrustado desde YouTube',
        image: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        favicon: defaultFavicon,
        siteName: 'YouTube',
        kind: 'youtube',
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
        embeddable: true
      };
      linkPreviewCache.set(cleanUrl, { data: ytPreview, expiresAt: Date.now() + 30 * 60 * 1000 });
      return res.json(ytPreview);
    }

    const driveMatch =
      cleanUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
      cleanUrl.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
    if (driveMatch && driveMatch[1]) {
      const fileId = driveMatch[1];
      const drivePreview: ServerLinkPreview = {
        url: cleanUrl,
        originalUrl: rawUrl,
        domain: 'drive.google.com',
        title: 'Archivo en Google Drive',
        description: 'Vista previa y visor integrado de documento o recurso en Google Drive',
        image: `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`,
        favicon: defaultFavicon,
        siteName: 'Google Drive',
        kind: 'google_drive',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        embeddable: true
      };
      // Attempt lightweight HTML title enrichment (public Drive files include <title>Name - Google Drive</title>)
      try {
        const drRes = await fetch(cleanUrl, {
          signal: AbortSignal.timeout(3000),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SENAWallPreview/1.0)' }
        });
        if (drRes.ok) {
          const html = (await drRes.text()).slice(0, 80000);
          const ogTitle = extractMetaTag(html, ['og:title', 'twitter:title']);
          const rawTitle = ogTitle || ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
          const cleanedTitle = decodeHtmlEntities(rawTitle).replace(/\s*-\s*Google Drive$/i, '').trim();
          if (cleanedTitle && !cleanedTitle.toLowerCase().includes('sign in') && !cleanedTitle.toLowerCase().includes('inicia sesión')) {
            drivePreview.title = cleanedTitle;
          }
        }
      } catch {
        // Keep friendly fallback
      }
      linkPreviewCache.set(cleanUrl, { data: drivePreview, expiresAt: Date.now() + 30 * 60 * 1000 });
      return res.json(drivePreview);
    }

    const preview: ServerLinkPreview = {
      url: cleanUrl,
      originalUrl: rawUrl,
      domain,
      title: domain.includes('chatgpt.com') ? 'Conversación o Recurso en ChatGPT' : `Recurso en ${domain}`,
      description: '',
      favicon: defaultFavicon,
      siteName: domain,
      kind: 'webpage',
      embeddable: false,
      blockedBySite: false
    };

    try {
      const response = await fetch(cleanUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(4500),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/*;q=0.8,*/*;q=0.5',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
        }
      });

      const finalUrl = response.url || cleanUrl;
      preview.url = finalUrl;
      try {
        const finalParsed = new URL(finalUrl);
        if (isPrivateIpOrHost(finalParsed.hostname)) {
          return res.status(400).json({ error: 'Redirección hacia dirección privada bloqueada' });
        }
        preview.domain = finalParsed.hostname.replace(/^www\./i, '');
      } catch {
        // ignore
      }

      const xfo = (response.headers.get('x-frame-options') || '').toLowerCase();
      const csp = (response.headers.get('content-security-policy') || '').toLowerCase();
      const frameAncestorsMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
      const blocksFrameByXfo = xfo.includes('deny') || xfo.includes('sameorigin');
      const blocksFrameByCsp = Boolean(
        frameAncestorsMatch &&
          !frameAncestorsMatch[1].includes('*') &&
          !frameAncestorsMatch[1].includes('https:')
      );
      preview.embeddable = response.ok && !blocksFrameByXfo && !blocksFrameByCsp;

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      preview.contentType = contentType;

      if (!response.ok) {
        preview.blockedBySite = true;
      } else if (contentType.startsWith('image/')) {
        preview.kind = 'image';
        preview.image = finalUrl;
        preview.title = path.basename(new URL(finalUrl).pathname) || `Imagen en ${preview.domain}`;
        preview.description = `Imagen alojada en ${preview.domain}`;
        preview.embeddable = true;
      } else if (contentType.includes('application/pdf')) {
        preview.kind = 'pdf';
        preview.title = path.basename(new URL(finalUrl).pathname) || `Documento PDF en ${preview.domain}`;
        preview.description = `Documento PDF en ${preview.domain}`;
      } else if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
        const rawText = await response.text();
        const html = rawText.slice(0, 220000);

        const ogTitle = extractMetaTag(html, ['og:title', 'twitter:title']);
        const titleTag = decodeHtmlEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
        const resolvedTitle = ogTitle || titleTag;
        if (
          resolvedTitle &&
          !/just a moment|attention required|cloudflare|access denied|403 forbidden/i.test(resolvedTitle)
        ) {
          preview.title = resolvedTitle;
        } else if (/just a moment|cloudflare/i.test(resolvedTitle)) {
          preview.blockedBySite = true;
        }

        const ogDesc = extractMetaTag(html, ['og:description', 'twitter:description', 'description']);
        if (ogDesc) preview.description = ogDesc.slice(0, 220);

        const ogSite = extractMetaTag(html, ['og:site_name']);
        if (ogSite) preview.siteName = ogSite;

        const ogImage = extractMetaTag(html, ['og:image', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']);
        if (ogImage) {
          try {
            preview.image = new URL(ogImage, finalUrl).href;
          } catch {
            preview.image = ogImage;
          }
        }

        const iconTag = (html.match(/<link\b[^>]*rel\s*=\s*["'][^"']*icon[^"']*["'][^>]*>/i) || [])[0] || '';
        const iconHref = (iconTag.match(/href\s*=\s*["']([^"']+)["']/i) || [])[1];
        if (iconHref) {
          try {
            preview.favicon = new URL(iconHref, finalUrl).href;
          } catch {
            preview.favicon = defaultFavicon;
          }
        }
      }
    } catch {
      preview.blockedBySite = true;
      preview.embeddable = false;
    }

    if (linkPreviewCache.size >= 300) {
      const oldestKey = linkPreviewCache.keys().next().value;
      if (oldestKey) linkPreviewCache.delete(oldestKey);
    }
    linkPreviewCache.set(cleanUrl, { data: preview, expiresAt: Date.now() + 30 * 60 * 1000 });
    res.json(preview);
  });

  // --- GEMINI AI EVALUATION RUBRIC GENERATOR (SENA) ---
  app.post('/api/ai/generate-rubric', async (req: Request, res: Response) => {
    try {
      const requestingUserId = (req.headers['x-user-id'] as string) || req.body.instructorId;
      const instructor = requestingUserId ? store.getUsers().find(u => u.id === requestingUserId) : store.getCurrentUser();
      const instructorName = instructor?.name || 'Instructor SENA';

      const rubric = await generateEvaluationRubric(req.body, instructorName);
      res.json({ success: true, rubric });
    } catch (err: any) {
      console.error('Error generating rubric with Gemini:', err);
      res.status(500).json({ error: err.message || 'Error al generar rúbrica pedagógica con IA' });
    }
  });

  // --- BRÚJULA DEL SABER: CHATBOT PEDAGÓGICO DE GEMINI PARA APRENDICES ---
  app.post('/api/ai/brujula-chat', async (req: Request, res: Response) => {
    try {
      const { messages, apprenticeContext, boardContext } = req.body;
      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: 'Se requiere el historial de mensajes de la conversación.' });
      }

      // Enrich apprentice context with active session user if available
      const requestingUserId = (req.headers['x-user-id'] as string) || '';
      const user = requestingUserId ? store.getUserById(requestingUserId) : store.getCurrentUser();

      const enrichedApprentice = {
        name: user?.name || apprenticeContext?.name || 'Aprendiz SENA',
        userType: user?.userType || apprenticeContext?.userType || 'aprendiz',
        role: user?.role || apprenticeContext?.role || 'estudiante',
        ficha: user?.ficha || apprenticeContext?.ficha,
        program: user?.trainingProgram || apprenticeContext?.program,
        regional: user?.regional || apprenticeContext?.regional,
        centro: user?.center || apprenticeContext?.centro,
      };

      const reply = await chatWithBrujulaDelSaber({
        messages,
        apprenticeContext: enrichedApprentice,
        boardContext
      });

      res.json({
        reply,
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      console.error('Error in /api/ai/brujula-chat:', err);
      res.status(500).json({ error: err.message || 'Error en la Brújula del Saber' });
    }
  });

  // Attach rubric directly to board as learning material
  app.post('/api/ai/rubrics/attach-to-board', (req: Request, res: Response) => {
    try {
      const { rubric, boardId } = req.body;
      if (!rubric || !boardId) {
        return res.status(400).json({ error: 'Se requiere la rúbrica y el ID del muro.' });
      }

      const board = store.getBoardById(boardId);
      const requestingUserId = (req.headers['x-user-id'] as string) || req.body.authorId || rubric.authorId;
      const instructorUser = requestingUserId ? store.getUserById(requestingUserId) : null;
      const boardCreator = board?.creatorId ? store.getUserById(board.creatorId) : null;

      const effectiveInstructorName = req.body.authorName
        || instructorUser?.name
        || board?.creatorName
        || boardCreator?.name
        || 'Instructor SENA';
      const effectiveInstructorId = requestingUserId
        || instructorUser?.id
        || board?.creatorId
        || 'user-docente-1';
      const effectiveInstructorRole = instructorUser?.role || 'docente';

      const criteriaList = (rubric.criteria || []).map((c: any) => 
        `• ${c.name} (${c.weightPercentage}% - Evidencia de ${c.evidenceType}):\n  - Excelente: ${c.levels?.excelente?.scoreRange || '90-100'} (${c.levels?.excelente?.description || ''})\n  - Bueno: ${c.levels?.bueno?.scoreRange || '75-89'}\n  - Aceptable: ${c.levels?.aceptable?.scoreRange || '60-74'}\n  - Deficiente: ${c.levels?.deficiente?.scoreRange || '0-59'}`
      ).join('\n\n');

      const recs = (rubric.pedagogicalRecommendations || []).map((r: string, i: number) => `${i + 1}. ${r}`).join('\n');

      const fullSummary = `${rubric.summary}\n\n📌 Competencia SENA:\n${rubric.competency}\n\n🎯 Resultado de Aprendizaje (RAP):\n${rubric.learningOutcome}\n\n📊 Criterios de Evaluación y Niveles de Desempeño:\n${criteriaList}\n\n💡 Recomendaciones Pedagógicas:\n${recs}\n\n🏛️ Lineamiento:\n${rubric.senaGuidelines}`;

      const newMaterial = store.createMaterial({
        boardId,
        boardTitle: board?.title || 'Muro SENA',
        title: rubric.title || `Rúbrica de Evaluación SENA: ${board?.title}`,
        description: fullSummary,
        type: 'material',
        competencia: rubric.competency,
        ficha: board?.title,
        duration: 'Evaluación Formativa Integral',
        authorId: effectiveInstructorId,
        authorName: effectiveInstructorName,
        authorRole: effectiveInstructorRole
      }, requestingUserId);

      persistMaterialToDb(newMaterial).catch(err => console.warn('Cloud SQL persistMaterial warn:', err.message));

      // Real-time alert to all participants of this board
      const notifs = store.notifyBoardParticipants(boardId, {
        type: 'new_guide',
        title: 'Nueva Rúbrica Pedagógica Publicada',
        message: `El instructor ${effectiveInstructorName} anexó la rúbrica de evaluación "${newMaterial.title}" al muro "${board?.title || 'Muro SENA'}".`,
        senderId: effectiveInstructorId,
        senderName: effectiveInstructorName,
        materialId: newMaterial.id,
        metadata: { guideType: 'material' }
      }, requestingUserId);
      broadcastNotifications(notifs);

      res.status(201).json({
        success: true,
        material: newMaterial,
        message: 'Rúbrica incorporada exitosamente como Material de Formación en el muro.'
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Error al adjuntar rúbrica al muro' });
    }
  });

  // --- REAL-TIME NOTIFICATIONS API ROUTES ---
  app.get('/api/notifications', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || (req.query.userId as string) || '';
    const user = userId ? store.getUserById(userId) : store.getCurrentUser();
    const effectiveUserId = user?.id || userId || 'all';

    const notifications = store.getNotificationsForUser(effectiveUserId);
    const unreadCount = store.getUnreadCountForUser(effectiveUserId);
    res.json({ notifications, unreadCount });
  });

  app.put('/api/notifications/:id/read', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || (req.body.userId as string) || '';
    const user = userId ? store.getUserById(userId) : store.getCurrentUser();
    const effectiveUserId = user?.id || userId;

    const success = store.markNotificationAsRead(req.params.id, effectiveUserId);
    updateUnreadCountForUser(effectiveUserId);
    res.json({ success, unreadCount: store.getUnreadCountForUser(effectiveUserId) });
  });

  app.put('/api/notifications/read-all', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || (req.body.userId as string) || '';
    const user = userId ? store.getUserById(userId) : store.getCurrentUser();
    const effectiveUserId = user?.id || userId;

    store.markAllNotificationsAsRead(effectiveUserId);
    updateUnreadCountForUser(effectiveUserId);
    res.json({ success: true, unreadCount: 0 });
  });

  app.delete('/api/notifications/:id', (req: Request, res: Response) => {
    const userId = (req.headers['x-user-id'] as string) || (req.query.userId as string) || '';
    const user = userId ? store.getUserById(userId) : store.getCurrentUser();
    const effectiveUserId = user?.id || userId;

    const success = store.deleteNotification(req.params.id, effectiveUserId);
    updateUnreadCountForUser(effectiveUserId);
    res.json({ success, unreadCount: store.getUnreadCountForUser(effectiveUserId) });
  });

  // Trigger interactive test notification for demo purposes
  app.post('/api/notifications/test', (req: Request, res: Response) => {
    const requestingUserId = (req.headers['x-user-id'] as string) || '';
    const user = requestingUserId ? store.getUserById(requestingUserId) : store.getCurrentUser();
    const { userId, type, title, message, boardId } = req.body;

    const targetUserId = userId || user?.id || 'all';
    const firstBoard = store.getBoards()[0];
    const targetBoard = boardId ? store.getBoardById(boardId) : firstBoard;

    const notif = store.createNotification({
      recipientId: targetUserId,
      boardId: targetBoard?.id || 'board-sustainable-cities',
      boardTitle: targetBoard?.title || 'Aula de Ciudades Sostenibles',
      type: type || 'new_guide',
      title: title || 'Alerta de Guía Didáctica en Vivo',
      message: message || 'El instructor ha publicado una nueva guía técnica con actividades prácticas para este trimestre.',
      senderName: 'Coordinación SENA en Vivo'
    });

    broadcastNotification(notif);
    res.status(201).json({ success: true, notification: notif });
  });

  // Reset demo seed
  app.post('/api/reset-seed', (_req: Request, res: Response) => {
    store.resetToSeed();
    res.json({ success: true, message: 'Datos de prueba reiniciados correctamente' });
  });

  // --- VITE MIDDLEWARE IN DEV OR STATIC IN PROD ---
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.resolve(distDir, 'index.html');
  const isProduction = process.env.NODE_ENV === 'production' || (fs.existsSync(distIndex) && process.env.NODE_ENV !== 'development');

  if (isProduction && fs.existsSync(distIndex)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndex);
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`SENA Wall Server running on http://0.0.0.0:${PORT} (Production: ${isProduction}) with Real-Time WebSockets`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
