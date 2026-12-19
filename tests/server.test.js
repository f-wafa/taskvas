import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { archiveProject } from '../src/archive.js';
import { writeJsonAtomic } from '../src/hub.js';
import { linkProject } from '../src/projects.js';
import { addTask } from '../src/tasks.js';
import { startServer } from '../src/server.js';
import { makeTempDir, removeDir } from './helpers.js';

const T0 = new Date(2026, 11, 15, 10, 0, 0);

function setup(t) {
  const root = makeTempDir();
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project', description: 'Demo description' });
  addTask(hub, 'demo', { title: 'Login page', tags: ['ui'], description: 'Form login' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Dashboard', priority: 'high' }, { now: T0 });
  const protoDir = path.join(hub, 'projects', 'demo', 'prototypes', 'T-0001', 'login-v1');
  fs.mkdirSync(path.join(protoDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(protoDir, 'index.html'), '<!doctype html><html><body>desktop login</body></html>');
  fs.writeFileSync(path.join(protoDir, 'mobile.html'), '<!doctype html><html><body>mobile login</body></html>');
  fs.writeFileSync(path.join(protoDir, 'assets', 'style.css'), 'body { color: red; }');
  return { root, hub, work, projectDir: path.join(hub, 'projects', 'demo'), protoDir };
}

async function withServer(t, options = {}) {
  const ctx = setup(t);
  const instance = await startServer({ hubDir: ctx.hub, port: 0, ...options });
  t.after(() => instance.close());
  t.after(() => removeDir(ctx.root));
  return { ...ctx, ...instance };
}

test('server core: health, projects list, project detail, and bind host', async (t) => {
  const { hub, base, server, url } = await withServer(t);
  const baseUrl = url;
  const address = server.address();
  assert.equal(address.address, '127.0.0.1');
  assert.notEqual(address.port, 0);

  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);
  assert.match(health.headers.get('content-type'), /application\/json/);
  assert.deepEqual(await health.json(), { ok: true, version: '0.2.0' });

  const projects = await fetch(`${baseUrl}/api/projects`);
  assert.equal(projects.status, 200);
  const projectList = await projects.json();
  assert.equal(projectList.length, 1);
  assert.equal(projectList[0].slug, 'demo');
  assert.equal(projectList[0].name, 'Demo Project');
  assert.equal(projectList[0].description, 'Demo description');

  const detail = await fetch(`${baseUrl}/api/projects/demo`);
  assert.equal(detail.status, 200);
  const payload = await detail.json();
  assert.equal(payload.project.slug, 'demo');
  assert.equal(payload.project.name, 'Demo Project');
  assert.equal(payload.project.description, 'Demo description');
  assert.equal(payload.tasks.length, 2);
  assert.equal(payload.tasks[0].id, 'T-0001');
  assert.deepEqual(payload.prototypes, [
    {
      id: 'T-0001/login-v1',
      taskId: 'T-0001',
      slug: 'login-v1',
      dir: 'T-0001/login-v1',
      hasMobile: true,
      mobileSource: 'mobile.html',
    },
  ]);
  assert.deepEqual(payload.canvas, { version: 1, prototypes: {} });
  assert.deepEqual(payload.warnings, []);

  const missing = await fetch(`${baseUrl}/api/projects/ghost`);
  assert.equal(missing.status, 404);
  assert.match((await missing.json()).error, /not found/i);

  const badMethod = await fetch(`${baseUrl}/api/health`, { method: 'POST' });
  assert.equal(badMethod.status, 405);
  assert.match((await badMethod.json()).error, /method not allowed/i);
});

test('server core: version option overrides /api/health', async (t) => {
  const { url } = await withServer(t, { version: '9.9.9-custom' });
  const health = await fetch(`${url}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, version: '9.9.9-custom' });
});

test('server core: rejects non-local Host headers and foreign Origins', async (t) => {
  const { url, server } = await withServer(t);
  const port = server.address().port;
  const rawHealth = (host) =>
    new Promise((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port, path: '/api/health', headers: { Host: host } },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            body += chunk;
          });
          res.on('end', () => resolve({ status: res.statusCode, body }));
        }
      );
      req.on('error', reject);
      req.end();
    });

  const badHost = await rawHealth(`evil.example:${port}`);
  assert.equal(badHost.status, 403);
  assert.match(badHost.body, /local host/i);
  const badPort = await rawHealth('127.0.0.1:1');
  assert.equal(badPort.status, 403);
  assert.equal((await rawHealth(`localhost:${port}`)).status, 200);
  assert.equal((await rawHealth(`127.0.0.1:${port}`)).status, 200);

  const foreignOrigin = await fetch(`${url}/api/health`, {
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(foreignOrigin.status, 403);
  assert.match((await foreignOrigin.json()).error, /Cross-origin/i);
  const mismatchedLocalOrigin = await fetch(`${url}/api/health`, {
    headers: { Origin: `http://localhost:${port}` },
  });
  assert.equal(mismatchedLocalOrigin.status, 403);
  const sameOrigin = await fetch(`${url}/api/health`, { headers: { Origin: url } });
  assert.equal(sameOrigin.status, 200);
});

test('project detail includes broken file warnings, prototype warnings, and canvas handling', async (t) => {
  const { hub, projectDir, url } = await withServer(t);

  fs.writeFileSync(path.join(projectDir, 'tasks', 'T-0003.json'), '{ broken');
  fs.mkdirSync(path.join(projectDir, 'prototypes', 'T-0002', 'no-index'), { recursive: true });
  writeJsonAtomic(path.join(projectDir, 'canvas.json'), {
    version: 1,
    prototypes: { 'T-0001/login-v1': { frames: { desktop: { x: 0, y: 0 }, mobile: { x: 2440, y: 0 } } } },
  });

  const detail = await fetch(`${url}/api/projects/demo`);
  assert.equal(detail.status, 200);
  const payload = await detail.json();
  assert.equal(payload.tasks.length, 2);
  assert.ok(payload.warnings.some((warning) => warning.file === 'T-0003.json'));
  assert.ok(
    payload.warnings.some(
      (warning) => warning.file === 'prototypes/T-0002/no-index/index.html' && /index\.html/.test(warning.message)
    )
  );
  assert.deepEqual(payload.canvas, {
    version: 1,
    prototypes: { 'T-0001/login-v1': { frames: { desktop: { x: 0, y: 0 }, mobile: { x: 2440, y: 0 } } } },
  });

  fs.writeFileSync(path.join(projectDir, 'canvas.json'), '{ broken');
  const brokenCanvas = await (await fetch(`${url}/api/projects/demo`)).json();
  assert.deepEqual(brokenCanvas.canvas, { version: 1, prototypes: {} });
  assert.ok(brokenCanvas.warnings.some((warning) => warning.file === 'canvas.json'));
});

test('GET /api/archives returns archive list with manifests', async (t) => {
  const { hub, root, url } = await withServer(t);
  const work2 = path.join(root, 'other-work');
  fs.mkdirSync(work2);
  linkProject(hub, { slug: 'other', dir: work2, name: 'Other Project' });
  addTask(hub, 'other', { title: 'Ship it' }, { now: T0 });
  archiveProject(hub, 'other', {
    note: 'Done',
    now: T0,
    snapshot: () => ({ ok: true, commit: null }),
  });
  const badDir = path.join(hub, 'archive', '2026', '12', '16');
  fs.mkdirSync(badDir, { recursive: true });
  fs.writeFileSync(path.join(badDir, 'broken.zip'), 'not a zip');

  const res = await fetch(`${url}/api/archives`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.archives.length, 1);
  assert.equal(data.archives[0].file, '2026/12/15/other.zip');
  assert.equal(data.archives[0].slug, 'other');
  assert.equal(data.archives[0].name, 'Other Project');
  assert.equal(data.archives[0].manifest.slug, 'other');
  assert.deepEqual(data.archives[0].manifest.counts, { tasks: 1, done: 0, prototypes: 0 });
  assert.equal(data.warnings.length, 1);
  assert.equal(data.warnings[0].file, '2026/12/16/broken.zip');
});

test('static UI and prototype files are served with traversal protection', async (t) => {
  const { url, hub, root, protoDir } = await withServer(t);
  fs.writeFileSync(path.join(protoDir, 'evil.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const secretFile = path.join(root, 'secret.txt');
  fs.writeFileSync(secretFile, 'TOP SECRET');

  const home = await fetch(`${url}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  const csp = home.headers.get('content-security-policy') || '';
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(await home.text(), /Taskvas/);

  const protoHtml = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/index.html`);
  assert.equal(protoHtml.status, 200);
  assert.match(protoHtml.headers.get('content-type'), /text\/html/);
  assert.match(await protoHtml.text(), /desktop login/);

  const mobile = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/mobile.html`);
  assert.equal(mobile.status, 200);
  assert.match(await mobile.text(), /mobile login/);

  const css = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/assets/style.css`);
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /text\/css/);

  const svg = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/evil.svg`);
  assert.equal(svg.status, 200);
  assert.match(svg.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(svg.headers.get('content-security-policy') || '', /sandbox/);
  assert.match(protoHtml.headers.get('content-security-policy') || '', /sandbox/);

  const head = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/index.html`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  const attempts = [
    `${url}/p/demo/prototypes/%2e%2e/%2e%2e/project.md`,
    `${url}/p/demo/prototypes/T-0001/login-v1/..%2f..%2f..%2fproject.md`,
    `${url}/p/demo/prototypes/T-0001/login-v1/%2e%2e%2f%2e%2e%2f%2e%2e%2fproject.md`,
    `${url}/p/demo/prototypes/T-0001/login-v1/..%5c..%5cproject.md`,
    `${url}/p/..%2f..%2f/package.json`,
    `${url}/%2e%2e/%2e%2e/secret.txt`,
    `${url}/..%2fsecret.txt`,
  ];
  for (const attempt of attempts) {
    const res = await fetch(attempt);
    assert.ok([400, 404].includes(res.status), `${attempt} returned ${res.status}`);
    const text = await res.text();
    assert.doesNotMatch(text, /TOP SECRET|# PRD|"name": "taskvas"/);
    assert.notEqual(res.status, 200);
  }

  const missingProto = await fetch(`${url}/p/demo/prototypes/T-0001/login-v1/missing.png`);
  assert.equal(missingProto.status, 404);
  const missingProject = await fetch(`${url}/p/ghost/prototypes/T-0001/x/index.html`);
  assert.equal(missingProject.status, 404);

  const unknownApi = await fetch(`${url}/api/nope`);
  assert.equal(unknownApi.status, 404);
  assert.ok((await unknownApi.json()).error);

  const unknownStatic = await fetch(`${url}/nope.html`);
  assert.equal(unknownStatic.status, 404);
});

test('startServer reports port conflicts clearly and allows retry after close', async (t) => {
  const { hub } = setup(t);
  t.after(() => removeDir(path.dirname(hub)));
  const first = await startServer({ hubDir: hub, port: 0 });
  try {
    await assert.rejects(startServer({ hubDir: hub, port: first.port }), /already in use/i);
    await first.close();
    const second = await startServer({ hubDir: hub, port: 0 });
    await second.close();
  } finally {
    await first.close().catch(() => {});
  }
});
