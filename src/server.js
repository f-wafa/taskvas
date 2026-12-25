import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { httpError } from './errors.js';
import { SLUG_PATTERN, isInside, writeJsonAtomic } from './hub.js';
import { listProjects, readProject } from './projects.js';
import { TASK_ID_PATTERN, addTask, listTasks, removeTask, updateTask } from './tasks.js';
import { canvasFilePath, listPrototypes, loadCanvas, validateCanvas } from './prototypes.js';
import { COMMENT_ID_PATTERN, addComment, listComments, removeComment, updateComment } from './comments.js';
import { listArchives, restoreArchive } from './archive.js';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
export const VERSION = pkg.version;
const DEFAULT_WEB_DIR = fileURLToPath(new URL('../web/', import.meta.url));
const MAX_BODY_BYTES = 1024 * 1024;
const ARCHIVE_FILE_PATTERN = /^\d{4}\/\d{2}\/\d{2}\/[a-z0-9][a-z0-9-]*\.zip$/;
const ARCHIVE_BASENAME_PATTERN = /^[a-z0-9][a-z0-9-]*\.zip$/;
const UI_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'self'; " +
  "object-src 'none'; base-uri 'none'; form-action 'self'";
const UI_SECURITY_HEADERS = {
  'Content-Security-Policy': UI_CSP,
};
const PROTOTYPE_CSP = 'sandbox allow-scripts allow-forms allow-modals allow-popups';
const LOCAL_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function parseLocalHost(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let parsed;
  try {
    parsed = new URL(`http://${value.trim()}`);
  } catch {
    return null;
  }
  if (
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!LOCAL_HOSTNAMES.has(hostname)) return null;
  return { hostname, port: parsed.port ? Number(parsed.port) : null };
}

function parseLocalOrigin(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!LOCAL_HOSTNAMES.has(hostname)) return null;
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  return { hostname, port };
}

function validateRequestAuthority(req) {
  const localPort = req.socket && req.socket.localPort;
  const host = parseLocalHost(req.headers.host);
  if (!host) throw httpError(403, 'Requests must use a local host address.');
  if (localPort && (host.port === null ? localPort !== 80 : host.port !== localPort)) {
    throw httpError(403, 'Invalid Host header.');
  }
  const originHeader = req.headers.origin;
  if (originHeader !== undefined) {
    const origin = parseLocalOrigin(originHeader);
    if (!origin || origin.hostname !== host.hostname || (localPort && origin.port !== localPort)) {
      throw httpError(403, 'Cross-origin requests are not allowed.');
    }
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function mimeType(file) {
  return MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function errorStatus(error) {
  if (error && Number.isInteger(error.status)) return error.status;
  return 500;
}

function sendJson(res, status, body, method = 'GET') {
  const data = Buffer.from(`${JSON.stringify(body)}\n`);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(method === 'HEAD' ? undefined : data);
}

function sendFile(req, res, file, { extraHeaders = {}, status = 200 } = {}) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    sendJson(res, 404, { error: 'Not found' }, req.method);
    return;
  }
  if (!stat.isFile()) {
    sendJson(res, 404, { error: 'Not found' }, req.method);
    return;
  }
  const headers = {
    'Content-Type': mimeType(file),
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  };
  res.writeHead(status, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(file);
  stream.on('error', () => {
    res.destroy();
  });
  stream.pipe(res);
}

function decodeSegment(segment) {
  let decoded;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    return null;
  }
  if (
    decoded === '' ||
    decoded === '.' ||
    decoded === '..' ||
    decoded.includes('/') ||
    decoded.includes('\\') ||
    decoded.includes('\0')
  ) {
    return null;
  }
  return decoded;
}

function decodeSegments(pathname) {
  const raw = pathname.split('/').slice(1);
  const segments = [];
  for (const part of raw) {
    const decoded = decodeSegment(part);
    if (decoded === null) return null;
    segments.push(decoded);
  }
  return segments;
}

function readBody(req, limit = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > limit) {
        settled = true;
        reject(httpError(413, 'Request body too large.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks));
    });
    req.on('error', (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

async function readJsonBody(req) {
  const contentType = req.headers['content-type'];
  const mediaType = contentType ? contentType.split(';', 1)[0].trim().toLowerCase() : '';
  if (mediaType !== 'application/json') {
    throw httpError(415, 'Content-Type must be application/json.');
  }
  const buffer = await readBody(req);
  if (buffer.length === 0) throw httpError(400, 'Request body is required.');
  let data;
  try {
    data = JSON.parse(buffer.toString('utf8'));
  } catch {
    throw httpError(400, 'Invalid JSON body.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw httpError(400, 'Request body must be a JSON object.');
  }
  return data;
}

function projectPayload(hubDir, slug) {
  const project = readProject(hubDir, slug);
  const { tasks, warnings: taskWarnings } = listTasks(hubDir, slug);
  const { prototypes, warnings: protoWarnings } = listPrototypes(hubDir, slug);
  const { canvas, warnings: canvasWarnings } = loadCanvas(hubDir, slug);
  return {
    project: {
      slug: project.slug,
      name: project.name,
      description: project.body,
      createdAt: project.meta.created || null,
    },
    tasks,
    prototypes,
    canvas,
    warnings: [...taskWarnings, ...protoWarnings, ...canvasWarnings],
  };
}

function handlePrototypeFile(req, res, hubDir, segments) {
  // segments: [slug, 'prototypes', ...fileParts]
  if (segments.length < 4 || segments[1] !== 'prototypes') {
    sendJson(res, 404, { error: 'Not found' }, req.method);
    return;
  }
  const slug = segments[0];
  if (!SLUG_PATTERN.test(slug)) {
    sendJson(res, 404, { error: `Project "${slug}" not found.` }, req.method);
    return;
  }
  const root = path.join(hubDir, 'projects', slug, 'prototypes');
  const fileParts = segments.slice(2);
  const target = path.resolve(root, ...fileParts);
  if (!isInside(root, target) || target === path.resolve(root)) {
    sendJson(res, 400, { error: 'Invalid path.' }, req.method);
    return;
  }
  let realRoot;
  let realTarget;
  try {
    realRoot = fs.realpathSync(root);
    realTarget = fs.realpathSync(target);
  } catch {
    sendJson(res, 404, { error: 'Not found' }, req.method);
    return;
  }
  if (!isInside(realRoot, realTarget)) {
    sendJson(res, 400, { error: 'Invalid path.' }, req.method);
    return;
  }
  sendFile(req, res, realTarget, {
    extraHeaders: {
      'Content-Security-Policy': PROTOTYPE_CSP,
    },
  });
}

function resolveProjectOrThrow(hubDir, slug) {
  if (!SLUG_PATTERN.test(slug)) throw httpError(404, `Project "${slug}" not found.`);
  return readProject(hubDir, slug);
}

async function handleTasksWrite(req, res, hubDir, slug, taskId) {
  const isCreate = taskId === undefined;
  if (isCreate) {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
      return;
    }
    resolveProjectOrThrow(hubDir, slug);
    const body = await readJsonBody(req);
    const task = addTask(hubDir, slug, body);
    sendJson(res, 201, task, req.method);
    return;
  }

  if (req.method !== 'PATCH' && req.method !== 'DELETE') {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }
  resolveProjectOrThrow(hubDir, slug);
  if (!TASK_ID_PATTERN.test(taskId)) {
    throw httpError(400, `Invalid task id ${JSON.stringify(taskId)} (expected e.g. T-0001).`);
  }
  if (req.method === 'PATCH') {
    const body = await readJsonBody(req);
    const task = updateTask(hubDir, slug, taskId, body);
    sendJson(res, 200, task, req.method);
    return;
  }
  const task = removeTask(hubDir, slug, taskId);
  sendJson(res, 200, { ok: true, task }, req.method);
}

async function handleComments(req, res, hubDir, slug, commentId, searchParams) {
  const isCollection = commentId === undefined;
  const allowed = isCollection ? ['GET', 'HEAD', 'POST'] : ['PATCH', 'DELETE'];
  if (!allowed.includes(req.method)) {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }
  resolveProjectOrThrow(hubDir, slug);

  if (isCollection) {
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const comment = addComment(hubDir, slug, body);
      sendJson(res, 201, comment, req.method);
      return;
    }
    const status = searchParams.get('status') ?? undefined;
    const prototypeId = searchParams.get('prototypeId') ?? undefined;
    const comments = listComments(hubDir, slug, { status, prototypeId });
    sendJson(res, 200, { comments }, req.method);
    return;
  }

  if (!COMMENT_ID_PATTERN.test(commentId)) {
    throw httpError(400, `Invalid comment id ${JSON.stringify(commentId)} (expected e.g. C-0001).`);
  }
  if (req.method === 'PATCH') {
    const body = await readJsonBody(req);
    const comment = updateComment(hubDir, slug, commentId, body);
    sendJson(res, 200, comment, req.method);
    return;
  }
  const comment = removeComment(hubDir, slug, commentId);
  sendJson(res, 200, { ok: true, comment }, req.method);
}

async function handleCanvasWrite(req, res, hubDir, slug) {
  if (req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }
  resolveProjectOrThrow(hubDir, slug);
  const body = await readJsonBody(req);
  const canvas = validateCanvas(body, 'canvas');
  writeJsonAtomic(canvasFilePath(hubDir, slug), canvas);
  sendJson(res, 200, canvas, req.method);
}

function findArchiveByBasename(hubDir, basename) {
  const root = path.resolve(hubDir, 'archive');
  const matches = [];
  const walk = (dir, prefix) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(path.join(dir, entry.name), relative);
      } else if (
        entry.isFile() &&
        entry.name === basename &&
        ARCHIVE_FILE_PATTERN.test(relative)
      ) {
        matches.push(relative);
      }
    }
  };
  walk(root, '');
  matches.sort((a, b) => b.localeCompare(a));
  if (matches.length === 0) return null;
  return path.resolve(root, ...matches[0].split('/'));
}

function resolveArchiveDownload(hubDir, fileSegments) {
  let relative;
  if (fileSegments.length === 1) {
    const basename = fileSegments[0];
    if (!ARCHIVE_BASENAME_PATTERN.test(basename)) {
      throw httpError(400, `Invalid archive file name ${JSON.stringify(basename)}.`);
    }
    const found = findArchiveByBasename(hubDir, basename);
    if (!found) throw httpError(404, `Archive file not found: ${basename}`);
    return found;
  }
  relative = fileSegments.join('/');
  if (!ARCHIVE_FILE_PATTERN.test(relative)) {
    throw httpError(400, `Invalid archive file name ${JSON.stringify(relative)}.`);
  }
  const archiveRoot = path.resolve(hubDir, 'archive');
  const target = path.resolve(archiveRoot, ...fileSegments);
  if (!isInside(archiveRoot, target)) throw httpError(400, 'Invalid archive file name.');
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    throw httpError(404, `Archive file not found: ${relative}`);
  }
  return target;
}

async function handleArchiveDownload(req, res, hubDir, fileSegments) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }
  const target = resolveArchiveDownload(hubDir, fileSegments);
  const basename = path.basename(target);
  sendFile(req, res, target, {
    extraHeaders: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${basename}"`,
    },
  });
}

async function handleArchiveRestore(req, res, hubDir) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }
  const body = await readJsonBody(req);
  if (typeof body.file !== 'string' || !body.file.trim()) {
    throw httpError(400, 'Field "file" is required (e.g. "2026/12/15/toko-online.zip").');
  }
  if (!ARCHIVE_FILE_PATTERN.test(body.file)) {
    throw httpError(400, `Invalid archive file ${JSON.stringify(body.file)}.`);
  }
  const archiveRoot = path.resolve(hubDir, 'archive');
  const target = path.resolve(archiveRoot, ...body.file.split('/'));
  if (!isInside(archiveRoot, target)) throw httpError(400, 'Invalid archive file.');
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    throw httpError(404, `Archive file not found: ${body.file}`);
  }
  const result = restoreArchive(hubDir, target, { force: body.force === true });
  sendJson(
    res,
    200,
    {
      ok: true,
      slug: result.slug,
      archive: body.file,
      manifest: result.manifest,
      snapshot: result.snapshot,
    },
    req.method
  );
}

async function handleApi(req, res, hubDir, pathname, version, searchParams = new URLSearchParams()) {
  if (pathname === '/api/health') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
      return;
    }
    sendJson(res, 200, { ok: true, version }, req.method);
    return;
  }

  if (pathname === '/api/projects') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
      return;
    }
    sendJson(res, 200, listProjects(hubDir), req.method);
    return;
  }

  if (pathname === '/api/archives') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
      return;
    }
    const { archives, warnings } = listArchives(hubDir);
    sendJson(res, 200, { archives, warnings }, req.method);
    return;
  }

  if (pathname === '/api/archives/restore') {
    await handleArchiveRestore(req, res, hubDir);
    return;
  }

  const segments = decodeSegments(pathname);
  if (!segments) throw httpError(400, 'Invalid path.');

  if (segments[0] !== 'api') {
    sendJson(res, 404, { error: 'Not found.' }, req.method);
    return;
  }

  if (segments[1] === 'archives' && segments[segments.length - 1] === 'download') {
    const fileSegments = segments.slice(2, -1);
    if (fileSegments.length === 0) throw httpError(400, 'Invalid archive file name.');
    await handleArchiveDownload(req, res, hubDir, fileSegments);
    return;
  }

  if (segments[1] === 'projects') {
    const slug = segments[2];
    if (!slug) {
      sendJson(res, 404, { error: 'Not found.' }, req.method);
      return;
    }
    if (segments.length === 3) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
        return;
      }
      if (!SLUG_PATTERN.test(slug)) {
        sendJson(res, 404, { error: `Project "${slug}" not found.` }, req.method);
        return;
      }
      try {
        sendJson(res, 200, projectPayload(hubDir, slug), req.method);
      } catch (error) {
        const status = errorStatus(error);
        sendJson(res, status === 404 ? 404 : 500, { error: error.message }, req.method);
      }
      return;
    }
    if (segments.length === 4 && segments[3] === 'tasks') {
      await handleTasksWrite(req, res, hubDir, slug, undefined);
      return;
    }
    if (segments.length === 5 && segments[3] === 'tasks') {
      await handleTasksWrite(req, res, hubDir, slug, segments[4]);
      return;
    }
    if (segments.length === 4 && segments[3] === 'canvas') {
      await handleCanvasWrite(req, res, hubDir, slug);
      return;
    }
    if (segments.length === 4 && segments[3] === 'comments') {
      await handleComments(req, res, hubDir, slug, undefined, searchParams);
      return;
    }
    if (segments.length === 5 && segments[3] === 'comments') {
      await handleComments(req, res, hubDir, slug, segments[4], searchParams);
      return;
    }
    sendJson(res, 404, { error: 'Not found.' }, req.method);
    return;
  }

  sendJson(res, 404, { error: 'Not found.' }, req.method);
}

async function handleRequest(req, res, { hubDir, webRoot, version }) {
  try {
    validateRequestAuthority(req);
  } catch (error) {
    sendJson(res, error.status || 403, { error: error.message }, req.method);
    return;
  }
  let url;
  try {
    url = new URL(req.url || '/', 'http://127.0.0.1');
  } catch {
    sendJson(res, 400, { error: 'Invalid URL.' }, req.method);
    return;
  }
  const pathname = url.pathname;

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, hubDir, pathname, version, url.searchParams);
    } catch (error) {
      if (!res.headersSent) sendJson(res, errorStatus(error), { error: error.message }, req.method);
      else res.destroy();
    }
    return;
  }

  const isReadMethod = req.method === 'GET' || req.method === 'HEAD';

  if (pathname.startsWith('/p/')) {
    if (!isReadMethod) {
      sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
      return;
    }
    const raw = pathname.split('/').slice(1);
    const segments = [];
    for (const part of raw) {
      if (part === '') {
        sendJson(res, 400, { error: 'Invalid path.' }, req.method);
        return;
      }
      const decoded = decodeSegment(part);
      if (decoded === null) {
        sendJson(res, 400, { error: 'Invalid path.' }, req.method);
        return;
      }
      segments.push(decoded);
    }
    handlePrototypeFile(req, res, hubDir, segments.slice(1));
    return;
  }

  if (!isReadMethod) {
    sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
    return;
  }

  if (pathname === '/' || pathname === '') {
    sendFile(req, res, path.join(webRoot, 'index.html'), { extraHeaders: UI_SECURITY_HEADERS });
    return;
  }
  const segments = decodeSegments(pathname);
  if (!segments) {
    sendJson(res, 400, { error: 'Invalid path.' }, req.method);
    return;
  }
  const target = path.resolve(webRoot, ...segments);
  if (!isInside(webRoot, target)) {
    sendJson(res, 400, { error: 'Invalid path.' }, req.method);
    return;
  }
  let realRoot;
  let realTarget;
  try {
    realRoot = fs.realpathSync(webRoot);
    realTarget = fs.realpathSync(target);
  } catch {
    sendJson(res, 404, { error: 'Not found.' }, req.method);
    return;
  }
  if (!isInside(realRoot, realTarget)) {
    sendJson(res, 400, { error: 'Invalid path.' }, req.method);
    return;
  }
  sendFile(req, res, realTarget, { extraHeaders: UI_SECURITY_HEADERS });
}

export function createRequestHandler({ hubDir, webDir = DEFAULT_WEB_DIR, version = VERSION } = {}) {
  if (!hubDir) throw new Error('hubDir is required.');
  const webRoot = path.resolve(webDir);
  return (req, res) => {
    handleRequest(req, res, { hubDir, webRoot, version }).catch((error) => {
      if (!res.headersSent) {
        sendJson(res, errorStatus(error), { error: error.message || 'Internal server error.' }, req.method);
      } else {
        res.destroy();
      }
    });
  };
}

export function createTaskvasServer(options = {}) {
  return http.createServer(createRequestHandler(options));
}

export function openUrl(url) {
  try {
    let command;
    let args;
    if (process.platform === 'win32') {
      command = 'cmd';
      args = ['/c', 'start', '', url];
    } else if (process.platform === 'darwin') {
      command = 'open';
      args = [url];
    } else {
      command = 'xdg-open';
      args = [url];
    }
    const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Opening a browser is best-effort.
  }
}

export async function startServer({
  hubDir,
  port = 4317,
  host = '127.0.0.1',
  open = false,
  version = VERSION,
  webDir = DEFAULT_WEB_DIR,
} = {}) {
  const server = createTaskvasServer({ hubDir, version, webDir });
  await new Promise((resolve, reject) => {
    const onError = (error) => {
      server.off('listening', onListening);
      if (error.code === 'EADDRINUSE') {
        reject(new Error(`Port ${port} is already in use. Try --port <other>.`));
      } else {
        reject(error);
      }
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const url = `http://${host}:${actualPort}`;
  if (open) openUrl(url);
  return {
    server,
    host,
    port: actualPort,
    url,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
      }),
  };
}
