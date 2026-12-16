import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SLUG_PATTERN, isInside } from './hub.js';
import { listProjects, readProject } from './projects.js';
import { listTasks } from './tasks.js';
import { listPrototypes, loadCanvas } from './prototypes.js';
import { listArchives } from './archive.js';

const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
export const VERSION = pkg.version;
const DEFAULT_WEB_DIR = fileURLToPath(new URL('../web/', import.meta.url));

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
  const isHtml = path.extname(realTarget).toLowerCase() === '.html' || path.extname(realTarget).toLowerCase() === '.htm';
  const extraHeaders = isHtml
    ? {
        'Content-Security-Policy':
          'sandbox allow-scripts allow-forms allow-modals allow-popups',
      }
    : {};
  sendFile(req, res, realTarget, { extraHeaders });
}

export function createRequestHandler({ hubDir, webDir = DEFAULT_WEB_DIR, version = VERSION } = {}) {
  if (!hubDir) throw new Error('hubDir is required.');
  const webRoot = path.resolve(webDir);
  const isReadMethod = (req) => req.method === 'GET' || req.method === 'HEAD';

  return (req, res) => {
    try {
      let url;
      try {
        url = new URL(req.url || '/', 'http://127.0.0.1');
      } catch {
        sendJson(res, 400, { error: 'Invalid URL.' }, req.method);
        return;
      }
      const pathname = url.pathname;

      if (pathname === '/api/health') {
        if (!isReadMethod(req)) {
          sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
          return;
        }
        sendJson(res, 200, { ok: true, version }, req.method);
        return;
      }

      if (pathname === '/api/projects') {
        if (!isReadMethod(req)) {
          sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
          return;
        }
        sendJson(res, 200, listProjects(hubDir), req.method);
        return;
      }

      if (pathname.startsWith('/api/projects/')) {
        const segments = decodeSegments(pathname);
        if (!segments) {
          sendJson(res, 400, { error: 'Invalid path.' }, req.method);
          return;
        }
        if (segments.length === 3 && segments[0] === 'api' && segments[1] === 'projects') {
          if (!isReadMethod(req)) {
            sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
            return;
          }
          const slug = segments[2];
          if (!SLUG_PATTERN.test(slug)) {
            sendJson(res, 404, { error: `Project "${slug}" not found.` }, req.method);
            return;
          }
          try {
            sendJson(res, 200, projectPayload(hubDir, slug), req.method);
          } catch (error) {
            if (/not found/i.test(error.message)) {
              sendJson(res, 404, { error: error.message }, req.method);
            } else {
              sendJson(res, 500, { error: error.message }, req.method);
            }
          }
          return;
        }
        sendJson(res, 404, { error: 'Not found.' }, req.method);
        return;
      }

      if (pathname === '/api/archives') {
        if (!isReadMethod(req)) {
          sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
          return;
        }
        const { archives } = listArchives(hubDir);
        sendJson(res, 200, archives, req.method);
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Not found.' }, req.method);
        return;
      }

      if (pathname.startsWith('/p/')) {
        if (!isReadMethod(req)) {
          sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
          return;
        }
        const raw = pathname.split('/').slice(1);
        const segments = [];
        for (const part of raw) {
          // Allow empty segments only via reject; every segment must decode safely.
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

      if (!isReadMethod(req)) {
        sendJson(res, 405, { error: 'Method not allowed.' }, req.method);
        return;
      }

      // Static web UI files.
      if (pathname === '/' || pathname === '') {
        sendFile(req, res, path.join(webRoot, 'index.html'));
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
      sendFile(req, res, realTarget);
    } catch (error) {
      if (!res.headersSent) {
        sendJson(res, 500, { error: error.message }, req.method);
      } else {
        res.destroy();
      }
    }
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
