import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { STATUS_COLUMNS, buildBoard, buildFrameSlots, pluralize } from '../web/board.js';
import { linkProject } from '../src/projects.js';
import { addTask, updateTask } from '../src/tasks.js';
import { startServer } from '../src/server.js';
import { makeTempDir, removeDir } from './helpers.js';

const T0 = new Date(2026, 11, 15, 10, 0, 0);

async function withServer(t) {
  const root = makeTempDir();
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project', description: 'A demo project' });
  addTask(hub, 'demo', { title: 'Login page', tags: ['ui', 'auth'] }, { now: T0 });
  addTask(hub, 'demo', { title: 'Dashboard', priority: 'high' }, { now: T0 });
  updateTask(hub, 'demo', 'T-0002', { status: 'doing' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Blocked thing' }, { now: T0 });
  updateTask(hub, 'demo', 'T-0003', { status: 'blocked' }, { now: T0 });
  const proto = path.join(hub, 'projects', 'demo', 'prototypes', 'T-0001', 'login-v1');
  fs.mkdirSync(proto, { recursive: true });
  fs.writeFileSync(path.join(proto, 'index.html'), '<!doctype html>');
  const instance = await startServer({ hubDir: hub, port: 0 });
  t.after(() => instance.close());
  t.after(() => removeDir(root));
  return { root, hub, url: instance.url };
}

test('board helpers group tasks into four columns with prototype counts', () => {
  assert.deepEqual(
    STATUS_COLUMNS.map((column) => column.label),
    ['Todo', 'Doing', 'Done', 'Blocked']
  );
  const tasks = [
    { id: 'T-0001', title: 'One', status: 'todo', priority: 'medium', tags: [] },
    { id: 'T-0002', title: 'Two', status: 'doing', priority: 'high', tags: ['ui'] },
    { id: 'T-0003', title: 'Three', status: 'done', priority: 'low', tags: [] },
    { id: 'T-0004', title: 'Four', status: 'blocked', priority: 'medium', tags: [] },
  ];
  const prototypes = [
    { taskId: 'T-0001', id: 'T-0001/a' },
    { taskId: 'T-0001', id: 'T-0001/b' },
    { taskId: 'T-0002', id: 'T-0002/a' },
  ];
  const board = buildBoard(tasks, prototypes);
  assert.deepEqual(
    board.map((column) => column.tasks.map((task) => task.id)),
    [['T-0001'], ['T-0002'], ['T-0003'], ['T-0004']]
  );
  assert.equal(board[0].tasks[0].prototypeCount, 2);
  assert.equal(board[1].tasks[0].prototypeCount, 1);
  assert.equal(board[2].tasks[0].prototypeCount, 0);
  assert.equal(board[3].tasks[0].prototypeCount, 0);
  assert.equal(buildBoard().length, 4);
  assert.deepEqual(buildBoard().map((column) => column.tasks), [[], [], [], []]);
  assert.equal(pluralize(0, 'task'), '0 tasks');
  assert.equal(pluralize(1, 'task'), '1 task');
  assert.equal(pluralize(2, 'prototype'), '2 prototypes');
});

test('frame slots show up to three prototype frames with overflow count', () => {
  const empty = buildFrameSlots([]);
  assert.equal(empty.slots.length, 3);
  assert.equal(empty.overflow, 0);
  assert.deepEqual(
    empty.slots.map((slot) => slot.prototype),
    [null, null, null]
  );
  assert.deepEqual(
    empty.slots.map((slot) => slot.label),
    ['01', '02', '03']
  );

  const prototypes = [
    { id: 'T-0001/a', taskId: 'T-0001', slug: 'login-v1' },
    { id: 'T-0001/b', taskId: 'T-0001', slug: 'login-v2' },
    { id: 'T-0001/c', taskId: 'T-0001', slug: 'login-v3' },
    { id: 'T-0001/d', taskId: 'T-0001', slug: 'login-v4' },
  ];
  const board = buildBoard([{ id: 'T-0001', title: 'One', status: 'todo', priority: 'low', tags: [] }], prototypes);
  assert.equal(board[0].tasks[0].prototypeCount, 4);
  assert.equal(board[0].tasks[0].prototypes.length, 4);

  const full = buildFrameSlots(board[0].tasks[0].prototypes);
  assert.equal(full.overflow, 1);
  assert.ok(full.slots.every((slot) => slot.prototype));
  assert.ok(full.slots.every((slot) => slot.variant >= 0 && slot.variant < 4));
  assert.equal(buildFrameSlots(prototypes, 2).overflow, 2);
});

test('web shell is served with topbar, project selector, tabs, and read views', async (t) => {
  const { url } = await withServer(t);

  const home = await fetch(`${url}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /text\/html/);
  const html = await home.text();
  assert.match(html, /<title>Taskvas<\/title>/);
  assert.match(html, /id="project-select"/);
  assert.match(html, /aria-label="Project"/);
  assert.match(html, /data-tab="board"/);
  assert.match(html, /data-tab="canvas"/);
  assert.match(html, /data-tab="archive"/);
  assert.match(html, /Board/);
  assert.match(html, /Canvas/);
  assert.match(html, /Archive/);
  assert.match(html, /id="view-board"/);
  assert.match(html, /id="view-canvas"/);
  assert.match(html, /id="view-archive"/);
  assert.match(html, /id="warnings"/);
  assert.match(html, /id="board"/);
  assert.match(html, /id="sheet-strip"/);
  assert.match(html, /class="lamp"/);
  assert.match(html, /<script type="module" src="\/app\.js"><\/script>/);
  assert.match(html, /href="\/styles\.css"/);
  assert.doesNotMatch(html, /(?:src|href)="https?:\/\//i);

  const css = await fetch(`${url}/styles.css`);
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /text\/css/);
  const styles = await css.text();
  assert.match(styles, /\.board\s*\{/);
  assert.match(styles, /grid-template-columns/);
  assert.match(styles, /\.card\s*\{/);
  assert.match(styles, /--safelight:/);
  assert.match(styles, /\.card-frames\s*\{/);
  assert.match(styles, /@media \(max-width: 860px\)/);

  const app = await fetch(`${url}/app.js`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get('content-type'), /javascript/);
  const appSource = await app.text();
  assert.match(appSource, /from '\/api\.js'/);
  assert.match(appSource, /from '\/board\.js'/);
  assert.match(appSource, /Warnings/);
  assert.match(appSource, /No tasks yet/);
  assert.match(appSource, /No projects yet/);
  assert.match(appSource, /loadProjects/);
  assert.match(appSource, /localStorage/);

  const api = await fetch(`${url}/api.js`);
  assert.equal(api.status, 200);
  assert.match(api.headers.get('content-type'), /javascript/);
  const apiSource = await api.text();
  assert.match(apiSource, /export function getProjects/);
  assert.match(apiSource, /export function getProject/);
  assert.match(apiSource, /export async function apiFetch/);

  const board = await fetch(`${url}/board.js`);
  assert.equal(board.status, 200);
  const boardSource = await board.text();
  for (const label of ['Todo', 'Doing', 'Done', 'Blocked']) {
    assert.match(boardSource, new RegExp(label));
  }
});
