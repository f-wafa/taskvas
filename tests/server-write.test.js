import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { archiveProject } from '../src/archive.js';
import { linkProject } from '../src/projects.js';
import { addTask } from '../src/tasks.js';
import { startServer } from '../src/server.js';
import { makeTempDir, removeDir } from './helpers.js';

const T0 = new Date(2026, 11, 15, 10, 0, 0);

async function withServer(t) {
  const root = makeTempDir();
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project' });
  const instance = await startServer({ hubDir: hub, port: 0 });
  t.after(() => instance.close());
  t.after(() => removeDir(root));
  return {
    root,
    hub,
    work,
    url: instance.url,
    projectDir: path.join(hub, 'projects', 'demo'),
  };
}

async function jsonRequest(url, method, body, headers = {}) {
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('write API: POST, PATCH, DELETE task and validation statuses', async (t) => {
  const { url, projectDir } = await withServer(t);

  const plainText = await fetch(`${url}/api/projects/demo/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ title: 'CSRF task' }),
  });
  assert.equal(plainText.status, 415);
  assert.match((await plainText.json()).error, /application\/json/i);
  const foreignOrigin = await fetch(`${url}/api/projects/demo/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
    body: JSON.stringify({ title: 'Foreign origin task' }),
  });
  assert.equal(foreignOrigin.status, 403);

  const create = await jsonRequest(`${url}/api/projects/demo/tasks`, 'POST', {
    title: 'Halaman login',
    description: 'Form login',
    priority: 'high',
    tags: ['UI', 'auth'],
  });
  assert.equal(create.status, 201);
  const created = await create.json();
  assert.equal(created.id, 'T-0001');
  assert.equal(created.title, 'Halaman login');
  assert.equal(created.status, 'todo');
  assert.equal(created.priority, 'high');
  assert.deepEqual(created.tags, ['ui', 'auth']);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(projectDir, 'tasks', 'T-0001.json'), 'utf8')), created);

  const badInputs = [
    [{}, /title/],
    [{ title: 'x', priority: 'urgent' }, /Invalid priority/],
    [{ title: 'x', status: 'done' }, /unknown field "status"/],
    [{ title: 'x', extra: 1 }, /unknown field "extra"/],
    [{ title: 'x', tags: ['a', 'a'] }, null],
  ];
  for (const [body, errorPattern] of badInputs) {
    const res = await jsonRequest(`${url}/api/projects/demo/tasks`, 'POST', body);
    if (errorPattern) {
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.match((await res.json()).error, errorPattern);
    } else {
      assert.equal(res.status, 201);
    }
  }
  const invalidJson = await jsonRequest(`${url}/api/projects/demo/tasks`, 'POST', '{ broken');
  assert.equal(invalidJson.status, 400);
  assert.match((await invalidJson.json()).error, /Invalid JSON/);
  const arrayBody = await jsonRequest(`${url}/api/projects/demo/tasks`, 'POST', '[]');
  assert.equal(arrayBody.status, 400);
  const emptyBody = await jsonRequest(`${url}/api/projects/demo/tasks`, 'POST', undefined);
  assert.equal(emptyBody.status, 400);
  const missingProject = await jsonRequest(`${url}/api/projects/ghost/tasks`, 'POST', { title: 'x' });
  assert.equal(missingProject.status, 404);
  const wrongMethod = await jsonRequest(`${url}/api/projects/demo/tasks`, 'PUT', { title: 'x' });
  assert.equal(wrongMethod.status, 405);

  const patch = await jsonRequest(`${url}/api/projects/demo/tasks/T-0001`, 'PATCH', {
    status: 'doing',
    tags: ['frontend'],
    description: 'Updated',
  });
  assert.equal(patch.status, 200);
  const patched = await patch.json();
  assert.equal(patched.status, 'doing');
  assert.deepEqual(patched.tags, ['frontend']);
  assert.equal(patched.description, 'Updated');
  assert.equal(patched.createdAt, created.createdAt);
  assert.ok(Date.parse(patched.updatedAt) >= Date.parse(created.updatedAt));

  for (const [id, body, status, pattern] of [
    ['T-0001', {}, 400, /No fields to update/],
    ['T-0001', { status: 'later' }, 400, /Invalid status/],
    ['T-0001', { id: 'T-0009' }, 400, /managed by taskvas/],
    ['T-9999', { status: 'done' }, 404, /not found/],
    ['not-an-id', { status: 'done' }, 400, /Invalid task id/],
  ]) {
    const res = await jsonRequest(`${url}/api/projects/demo/tasks/${id}`, 'PATCH', body);
    assert.equal(res.status, status, `${id} ${JSON.stringify(body)}`);
    assert.match((await res.json()).error, pattern);
  }
  const patchWrongMethod = await jsonRequest(`${url}/api/projects/demo/tasks/T-0001`, 'POST', {});
  assert.equal(patchWrongMethod.status, 405);
  const patchMissingProject = await jsonRequest(`${url}/api/projects/ghost/tasks/T-0001`, 'PATCH', { status: 'done' });
  assert.equal(patchMissingProject.status, 404);

  const detailBefore = await (await fetch(`${url}/api/projects/demo`)).json();
  assert.ok(detailBefore.tasks.some((task) => task.id === 'T-0001'));

  const del = await fetch(`${url}/api/projects/demo/tasks/T-0001`, { method: 'DELETE' });
  assert.equal(del.status, 200);
  const deleted = await del.json();
  assert.equal(deleted.ok, true);
  assert.equal(deleted.task.id, 'T-0001');
  assert.equal(fs.existsSync(path.join(projectDir, 'tasks', 'T-0001.json')), false);

  const delAgain = await fetch(`${url}/api/projects/demo/tasks/T-0001`, { method: 'DELETE' });
  assert.equal(delAgain.status, 404);
  const delInvalid = await fetch(`${url}/api/projects/demo/tasks/nope`, { method: 'DELETE' });
  assert.equal(delInvalid.status, 400);
  const delWrongMethod = await jsonRequest(`${url}/api/projects/demo/tasks/T-0002`, 'POST', {});
  assert.equal(delWrongMethod.status, 405);

  fs.writeFileSync(path.join(projectDir, 'tasks', 'T-0002.json'), '{ broken');
  const corruptPatch = await jsonRequest(`${url}/api/projects/demo/tasks/T-0002`, 'PATCH', {
    status: 'done',
  });
  assert.equal(corruptPatch.status, 500);
  assert.match((await corruptPatch.json()).error, /Invalid JSON/);
});

test('write API: PUT canvas validates strictly and persists atomically', async (t) => {
  const { url, projectDir } = await withServer(t);
  const canvas = {
    version: 1,
    prototypes: {
      'T-0001/login-v1': {
        frames: {
          desktop: { x: 0, y: 0 },
          tablet: { x: 1600, y: 0 },
          mobile: { x: 2440, y: 0 },
        },
      },
    },
  };

  const put = await jsonRequest(`${url}/api/projects/demo/canvas`, 'PUT', canvas);
  assert.equal(put.status, 200);
  assert.deepEqual(await put.json(), canvas);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(projectDir, 'canvas.json'), 'utf8')), canvas);

  const detail = await (await fetch(`${url}/api/projects/demo`)).json();
  assert.deepEqual(detail.canvas, canvas);

  const invalidBodies = [
    { version: 2, prototypes: {} },
    { version: 1, prototypes: {}, extra: true },
    { version: 1, prototypes: { bad: { frames: {} } } },
    { version: 1, prototypes: { 'T-0001/login': { frames: { phone: { x: 0, y: 0 } } } } },
    { version: 1, prototypes: { 'T-0001/login': { frames: { desktop: { x: '0', y: 0 } } } } },
    { version: 1, prototypes: { 'T-0001/login': { frames: { desktop: { x: 0, y: null } } } } },
  ];
  for (const body of invalidBodies) {
    const res = await jsonRequest(`${url}/api/projects/demo/canvas`, 'PUT', body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok((await res.json()).error);
  }
  const notJson = await jsonRequest(`${url}/api/projects/demo/canvas`, 'PUT', '{ nope');
  assert.equal(notJson.status, 400);
  const wrongMethod = await fetch(`${url}/api/projects/demo/canvas`);
  assert.equal(wrongMethod.status, 405);
  const missingProject = await jsonRequest(`${url}/api/projects/ghost/canvas`, 'PUT', canvas);
  assert.equal(missingProject.status, 404);

  // Failed writes must not clobber the existing canvas.
  const still = JSON.parse(fs.readFileSync(path.join(projectDir, 'canvas.json'), 'utf8'));
  assert.deepEqual(still, canvas);
});

test('write API: archive download, traversal rejection, and restore', async (t) => {
  const { root, hub, url } = await withServer(t);
  const workOther = path.join(root, 'other');
  fs.mkdirSync(workOther);
  linkProject(hub, { slug: 'other', dir: workOther, name: 'Other Project' });
  addTask(hub, 'other', { title: 'Ship it' }, { now: T0 });
  const archived = archiveProject(hub, 'other', {
    note: 'Done',
    now: T0,
    snapshot: () => ({ ok: true, commit: null }),
  });

  const download = await fetch(`${url}/api/archives/2026/12/15/other.zip/download`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-type'), /application\/zip/);
  assert.match(download.headers.get('content-disposition'), /attachment; filename="other\.zip"/);
  const bytes = Buffer.from(await download.arrayBuffer());
  assert.deepEqual(bytes, fs.readFileSync(archived.path));

  const byName = await fetch(`${url}/api/archives/other.zip/download`);
  assert.equal(byName.status, 200);
  assert.deepEqual(Buffer.from(await byName.arrayBuffer()), fs.readFileSync(archived.path));

  const newerDir = path.join(hub, 'archive', '2026', '12', '16');
  fs.mkdirSync(newerDir, { recursive: true });
  fs.writeFileSync(path.join(newerDir, 'other.zip'), 'newer archive copy');
  const latestByName = await fetch(`${url}/api/archives/other.zip/download`);
  assert.equal(latestByName.status, 200);
  assert.equal(Buffer.from(await latestByName.arrayBuffer()).toString(), 'newer archive copy');

  const missingZip = await fetch(`${url}/api/archives/2026/12/15/missing.zip/download`);
  assert.equal(missingZip.status, 404);
  const badName = await fetch(`${url}/api/archives/not-a-zip/download`);
  assert.equal(badName.status, 400);
  for (const attempt of [
    `${url}/api/archives/..%2f..%2fpackage.json/download`,
    `${url}/api/archives/%2e%2e/%2e%2e/package.json/download`,
    `${url}/api/archives/2026/12/15/..%2fother.zip/download`,
    `${url}/api/archives/2026/12/15/%2e%2e%2fother.zip/download`,
  ]) {
    const res = await fetch(attempt);
    assert.ok([400, 404].includes(res.status), `${attempt} returned ${res.status}`);
  }

  const corruptPath = path.join(hub, 'archive', '2026', '12', '15', 'corrupt.zip');
  fs.writeFileSync(corruptPath, 'not a zip');

  const restore = await jsonRequest(`${url}/api/archives/restore`, 'POST', {
    file: '2026/12/15/other.zip',
  });
  assert.equal(restore.status, 200);
  const restored = await restore.json();
  assert.equal(restored.ok, true);
  assert.equal(restored.slug, 'other');
  assert.equal(restored.archive, '2026/12/15/other.zip');
  assert.equal(restored.manifest.slug, 'other');
  assert.ok(fs.existsSync(path.join(hub, 'projects', 'other', 'project.md')));
  const otherDetail = await (await fetch(`${url}/api/projects/other`)).json();
  assert.equal(otherDetail.tasks.length, 1);

  const conflict = await jsonRequest(`${url}/api/archives/restore`, 'POST', {
    file: '2026/12/15/other.zip',
  });
  assert.equal(conflict.status, 409);
  assert.match((await conflict.json()).error, /already exists/i);

  const conflictForce = await jsonRequest(`${url}/api/archives/restore`, 'POST', {
    file: '2026/12/15/other.zip',
    force: true,
  });
  assert.ok([400, 409].includes(conflictForce.status));

  const corrupt = await jsonRequest(`${url}/api/archives/restore`, 'POST', {
    file: '2026/12/15/corrupt.zip',
  });
  assert.equal(corrupt.status, 400);
  const missingFile = await jsonRequest(`${url}/api/archives/restore`, 'POST', {
    file: '2026/12/15/missing.zip',
  });
  assert.equal(missingFile.status, 404);
  for (const file of [undefined, '', '../other.zip', '/etc/passwd', '2026/12/15/../other.zip']) {
    const res = await jsonRequest(`${url}/api/archives/restore`, 'POST', file === undefined ? {} : { file });
    assert.equal(res.status, 400, JSON.stringify(file));
  }
  const wrongMethod = await fetch(`${url}/api/archives/restore`);
  assert.equal(wrongMethod.status, 405);
});
