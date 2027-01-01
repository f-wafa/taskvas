import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  archiveDownloadUrl,
  formatArchiveDate,
  formatBytes,
  sortArchives,
} from '../web/archive.js';
import { STATUS_COLUMNS, buildBoard, buildFrameSlots, pluralize } from '../web/board.js';
import {
  MAX_COMMENT_BODY,
  anchorToWorld,
  clampUnit,
  commentPinLabel,
  extractCommentList,
  formatCommentTime,
  frameLabelFor,
  normalizeAnchor,
  openCommentCount,
  removeComment as removeCommentFromList,
  replaceComment,
  sortComments,
  validateCommentBody,
  worldToAnchor,
} from '../web/comments.js';
import {
  FIT_PADDING,
  FRAME_PRESETS,
  GRID_MAJOR_EVERY,
  GRID_MAX_PX,
  GRID_MIN_PX,
  SAVE_DEBOUNCE_MS,
  ZOOM_MAX,
  ZOOM_MIN,
  autoLayoutFrames,
  buildCanvasPayload,
  centerViewport,
  clampZoom,
  fitBounds,
  formatZoom,
  frameSource,
  frameUrl,
  gridMetrics,
  layoutBounds,
  panBy,
  resetAllFramePositions,
  resetFramePosition,
  resolveLayout,
  zoomAt,
} from '../web/canvas.js';
import {
  buildCreatePayload,
  buildUpdatePayload,
  formatTags,
  parseTags,
  taskFormValues,
  validateTaskForm,
} from '../web/task-form.js';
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

test('archive helpers format metadata, sort newest first, and encode download paths', () => {
  assert.equal(
    archiveDownloadUrl('2026/12/17/demo.zip'),
    '/api/archives/2026/12/17/demo.zip/download'
  );
  assert.equal(
    archiveDownloadUrl('2026/12/17/demo 2.zip'),
    '/api/archives/2026/12/17/demo%202.zip/download'
  );
  assert.equal(archiveDownloadUrl(''), '');
  assert.equal(archiveDownloadUrl(null), '');

  const sorted = sortArchives([
    { file: '2026/12/15/old.zip', archivedAt: '2026-12-15T10:00:00.000Z' },
    { file: '2026/12/17/new.zip', archivedAt: '2026-12-17T10:00:00.000Z' },
    { file: '2026/12/16/tie-b.zip', archivedAt: '2026-12-16T10:00:00.000Z' },
    { file: '2026/12/16/tie-a.zip', archivedAt: '2026-12-16T10:00:00.000Z' },
  ]);
  assert.deepEqual(
    sorted.map((archive) => archive.file),
    [
      '2026/12/17/new.zip',
      '2026/12/16/tie-b.zip',
      '2026/12/16/tie-a.zip',
      '2026/12/15/old.zip',
    ]
  );
  assert.deepEqual(sortArchives(null), []);

  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(20480), '20 KB');
  assert.equal(formatBytes(1572864), '1.5 MB');
  assert.equal(formatBytes(undefined), '');

  assert.equal(formatArchiveDate('not a date'), 'Unknown date');
  assert.equal(formatArchiveDate(undefined), 'Unknown date');
  assert.match(formatArchiveDate('2026-12-17T07:10:00.000Z'), /2026/);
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

test('task form helpers normalize tags and validate payloads', () => {
  assert.deepEqual(parseTags(' UI, #Auth , ui,, canvas '), ['ui', 'auth', 'canvas']);
  assert.deepEqual(parseTags(''), []);
  assert.deepEqual(parseTags(['One', 'two']), ['one', 'two']);
  assert.equal(formatTags(['ui', 'canvas']), 'ui, canvas');
  assert.equal(formatTags(undefined), '');

  assert.deepEqual(taskFormValues({}), {
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    tags: '',
  });
  assert.deepEqual(
    taskFormValues({
      title: 'Login',
      description: 'Form',
      status: 'blocked',
      priority: 'high',
      tags: ['ui'],
    }),
    { title: 'Login', description: 'Form', status: 'blocked', priority: 'high', tags: 'ui' }
  );

  const blank = validateTaskForm({ title: '   ', priority: 'medium', tags: '' });
  assert.equal(blank.valid, false);
  assert.equal(blank.errors.title, 'Title is required.');

  const tooLong = validateTaskForm({
    title: 'ok',
    priority: 'medium',
    tags: 'x'.repeat(33),
  });
  assert.equal(tooLong.valid, false);
  assert.match(tooLong.errors.tags, /32/);

  const values = {
    title: '  New\ntask  ',
    description: ' Details ',
    status: 'doing',
    priority: 'high',
    tags: '#ui, api, ui',
  };
  assert.deepEqual(buildCreatePayload(values), {
    title: 'New task',
    description: 'Details',
    priority: 'high',
    tags: ['ui', 'api'],
  });
  assert.deepEqual(buildUpdatePayload(values), {
    title: 'New task',
    description: 'Details',
    status: 'doing',
    priority: 'high',
    tags: ['ui', 'api'],
  });
  assert.equal(validateTaskForm(values, { requireStatus: true }).valid, true);
  assert.equal(
    validateTaskForm({ ...values, status: 'nope' }, { requireStatus: true }).errors.status,
    'Choose a status.'
  );
});

test('canvas layout helpers place three real-size frames per prototype', () => {
  assert.deepEqual(
    FRAME_PRESETS.map((preset) => [preset.name, preset.width, preset.height]),
    [
      ['desktop', 1440, 900],
      ['tablet', 768, 1024],
      ['mobile', 390, 844],
    ]
  );
  assert.deepEqual(autoLayoutFrames(0), {
    desktop: { x: 0, y: 0 },
    tablet: { x: 1600, y: 0 },
    mobile: { x: 2440, y: 0 },
  });
  const second = autoLayoutFrames(1);
  assert.equal(second.desktop.x, 0);
  assert.ok(second.desktop.y > 1024);

  const prototype = { id: 'T-0001/login-v1', taskId: 'T-0001', slug: 'login-v1', hasMobile: true };
  assert.equal(frameSource(prototype, 'mobile'), 'mobile.html');
  assert.equal(frameSource(prototype, 'desktop'), 'index.html');
  assert.equal(frameSource({ ...prototype, hasMobile: false }, 'mobile'), 'index.html');
  assert.equal(
    frameUrl('demo', prototype, 'mobile'),
    '/p/demo/prototypes/T-0001/login-v1/mobile.html'
  );
  assert.equal(
    frameUrl('demo', { ...prototype, hasMobile: false }, 'mobile'),
    '/p/demo/prototypes/T-0001/login-v1/index.html'
  );

  const fixed = resolveLayout(
    [prototype],
    { version: 1, prototypes: { [prototype.id]: { frames: { desktop: { x: 40, y: 60 } } } } }
  );
  assert.deepEqual(
    fixed[0].frames.map((frame) => [
      frame.name,
      frame.width,
      frame.height,
      frame.x,
      frame.y,
      frame.source,
    ]),
    [
      ['desktop', 1440, 900, 40, 60, 'index.html'],
      ['tablet', 768, 1024, 1600, 0, 'index.html'],
      ['mobile', 390, 844, 2440, 0, 'mobile.html'],
    ]
  );
  assert.deepEqual(layoutBounds(fixed), { x: 40, y: 0, width: 2790, height: 1024 });
});

test('canvas resets a moved frame or every frame back to the auto layout', () => {
  const first = { id: 'T-0001/login-v1', taskId: 'T-0001', slug: 'login-v1', hasMobile: true };
  const second = { id: 'T-0002/home-v1', taskId: 'T-0002', slug: 'home-v1', hasMobile: false };
  const layouts = resolveLayout([first, second], {
    version: 1,
    prototypes: {
      [first.id]: { frames: { desktop: { x: 120, y: 80 }, tablet: { x: 900, y: 50 } } },
      [second.id]: { frames: { mobile: { x: 22, y: 33 } } },
    },
  });

  const single = resetFramePosition(layouts, first.id, 'desktop');
  assert.equal(single.changed, true);
  assert.deepEqual(
    single.layouts.map((prototype) =>
      prototype.frames.map((frame) => [frame.name, frame.x, frame.y])
    ),
    [
      [
        ['desktop', 0, 0],
        ['tablet', 900, 50],
        ['mobile', 2440, 0],
      ],
      [
        ['desktop', 0, 1264],
        ['tablet', 1600, 1264],
        ['mobile', 22, 33],
      ],
    ]
  );
  assert.equal(single.layouts[0].frames[0].source, 'index.html');
  assert.equal(single.layouts[0].frames[2].source, 'mobile.html');
  assert.deepEqual(
    layouts[0].frames.map((frame) => [frame.x, frame.y]),
    [
      [120, 80],
      [900, 50],
      [2440, 0],
    ]
  );
  const unchangedFrame = resetFramePosition(single.layouts, first.id, 'desktop');
  assert.equal(unchangedFrame.changed, false);
  assert.equal(unchangedFrame.layouts, single.layouts);
  assert.equal(resetFramePosition(layouts, 'missing/proto', 'desktop').changed, false);
  assert.equal(resetFramePosition(layouts, first.id, 'unknown').changed, false);

  const all = resetAllFramePositions(layouts);
  assert.equal(all.changed, true);
  assert.deepEqual(
    all.layouts.map((prototype) =>
      prototype.frames.map((frame) => [frame.name, frame.x, frame.y])
    ),
    [
      [
        ['desktop', 0, 0],
        ['tablet', 1600, 0],
        ['mobile', 2440, 0],
      ],
      [
        ['desktop', 0, 1264],
        ['tablet', 1600, 1264],
        ['mobile', 2440, 1264],
      ],
    ]
  );
  assert.deepEqual(buildCanvasPayload(all.layouts, null).prototypes[second.id].frames, {
    desktop: { x: 0, y: 1264 },
    tablet: { x: 1600, y: 1264 },
    mobile: { x: 2440, y: 1264 },
  });
  const unchangedAll = resetAllFramePositions(all.layouts);
  assert.equal(unchangedAll.changed, false);
  assert.deepEqual(resetAllFramePositions(), { layouts: [], changed: false });
});

test('canvas viewport math clamps zoom, anchors zoom, and fits bounds', () => {
  assert.equal(clampZoom(0.01), ZOOM_MIN);
  assert.equal(clampZoom(10), ZOOM_MAX);
  assert.equal(clampZoom(0.5), 0.5);
  assert.equal(clampZoom(Number.NaN), 1);
  assert.equal(formatZoom(0.456), '46%');

  assert.deepEqual(panBy({ x: 10, y: 20, zoom: 1 }, 5, -8), { x: 15, y: 12, zoom: 1 });

  const zoomed = zoomAt({ x: 100, y: 50, zoom: 1 }, { x: 300, y: 200 }, 2);
  assert.deepEqual(zoomed, { x: -100, y: -100, zoom: 2 });
  const worldBefore = { x: (300 - 100) / 1, y: (200 - 50) / 1 };
  const worldAfter = { x: (300 - zoomed.x) / zoomed.zoom, y: (200 - zoomed.y) / zoomed.zoom };
  assert.deepEqual(worldAfter, worldBefore);

  const bounds = { x: 0, y: 0, width: 2830, height: 1024 };
  const fitted = fitBounds(bounds, { width: 1440, height: 900 });
  const expectedZoom = (1440 - FIT_PADDING * 2) / 2830;
  assert.ok(Math.abs(fitted.zoom - Math.round(expectedZoom * 1000) / 1000) < 0.002);
  assert.ok(fitted.zoom >= ZOOM_MIN && fitted.zoom <= 1);
  assert.ok(Math.abs(fitted.x - (1440 - 2830 * fitted.zoom) / 2) < 0.001);
  assert.ok(Math.abs(fitted.y - (900 - 1024 * fitted.zoom) / 2) < 0.001);

  const small = fitBounds({ x: 0, y: 0, width: 390, height: 390 }, { width: 1440, height: 900 });
  assert.equal(small.zoom, 1);
  assert.deepEqual(fitBounds(null, { width: 1440, height: 900 }), { x: 0, y: 0, zoom: 1 });
});

test('canvas layout uses mobile.html when the API detects it', async (t) => {
  const { hub, url } = await withServer(t);
  const proto = path.join(hub, 'projects', 'demo', 'prototypes', 'T-0001', 'login-v1');
  fs.writeFileSync(path.join(proto, 'mobile.html'), '<!doctype html>');
  const payload = await (await fetch(`${url}/api/projects/demo`)).json();
  assert.equal(payload.prototypes[0].hasMobile, true);
  const layout = resolveLayout(payload.prototypes, payload.canvas);
  const frames = layout[0].frames;
  assert.equal(frames.length, 3);
  const mobile = frames.find((frame) => frame.name === 'mobile');
  assert.equal(mobile.source, 'mobile.html');
  assert.equal(
    frameUrl('demo', payload.prototypes[0], 'mobile'),
    '/p/demo/prototypes/T-0001/login-v1/mobile.html'
  );
  const res = await fetch(`${url}${frameUrl('demo', payload.prototypes[0], 'mobile')}`);
  assert.equal(res.status, 200);
});

test('canvas grid metrics keep an adaptive cutting-mat grid aligned to the world', () => {
  const atOne = gridMetrics({ x: 0, y: 0, zoom: 1 });
  assert.equal(atOne.cell, 40);
  assert.equal(atOne.major, 40 * GRID_MAJOR_EVERY);
  assert.deepEqual(gridMetrics(), atOne);
  assert.deepEqual(centerViewport({ width: 800, height: 600 }), { x: 400, y: 300, zoom: 1 });
  assert.deepEqual(centerViewport({ width: 0, height: 0 }), { x: 0, y: 0, zoom: 1 });

  for (const zoom of [0.1, 0.214, 0.5, 1, 1.6, 3]) {
    const metrics = gridMetrics({ x: 0, y: 0, zoom });
    assert.ok(metrics.cell >= GRID_MIN_PX && metrics.cell < GRID_MAX_PX, `cell at ${zoom}`);
    assert.ok(Math.abs(metrics.major - metrics.cell * GRID_MAJOR_EVERY) < 0.002);
  }

  const x = -1234.5;
  const y = 987.25;
  const panned = gridMetrics({ x, y, zoom: 1.37 });
  assert.ok(panned.offsetX >= 0 && panned.offsetX < panned.cell);
  assert.ok(panned.offsetY >= 0 && panned.offsetY < panned.cell);
  const cellSteps = (x - panned.offsetX) / panned.cell;
  assert.ok(Math.abs(cellSteps - Math.round(cellSteps)) < 0.001);
  const majorSteps = (x - panned.majorOffsetX) / panned.major;
  assert.ok(Math.abs(majorSteps - Math.round(majorSteps)) < 0.001);
  assert.ok(SAVE_DEBOUNCE_MS >= 200 && SAVE_DEBOUNCE_MS <= 2000);
});

test('canvas payload saves one moved prototype and preserves other entries', () => {
  const prototype = { id: 'T-0001/login-v1', taskId: 'T-0001', slug: 'login-v1', hasMobile: true };
  const layouts = resolveLayout(
    [prototype],
    { version: 1, prototypes: { [prototype.id]: { frames: { desktop: { x: 40, y: 60 } } } } }
  );
  layouts[0].frames[1].x = 1800;
  const base = {
    version: 1,
    prototypes: { 'T-0009/other': { frames: { desktop: { x: 7, y: 8 } } } },
  };
  const payload = buildCanvasPayload(layouts, base, prototype.id);
  assert.deepEqual(payload, {
    version: 1,
    prototypes: {
      'T-0009/other': { frames: { desktop: { x: 7, y: 8 } } },
      [prototype.id]: {
        frames: {
          desktop: { x: 40, y: 60 },
          tablet: { x: 1800, y: 0 },
          mobile: { x: 2440, y: 0 },
        },
      },
    },
  });
  assert.equal(resolveLayout([prototype], payload)[0].frames[1].x, 1800);
  assert.deepEqual(
    buildCanvasPayload(layouts).prototypes[prototype.id],
    payload.prototypes[prototype.id]
  );
  assert.deepEqual(buildCanvasPayload([], base), {
    version: 1,
    prototypes: { 'T-0009/other': { frames: { desktop: { x: 7, y: 8 } } } },
  });
});

test('canvas drag payload persists through PUT canvas and survives a reload', async (t) => {
  const { url } = await withServer(t);
  const detail = await (await fetch(`${url}/api/projects/demo`)).json();
  const layouts = resolveLayout(detail.prototypes, detail.canvas);
  const prototype = layouts[0];
  prototype.frames[0].x = 120;
  prototype.frames[0].y = 80;
  const payload = buildCanvasPayload(layouts, detail.canvas, prototype.id);
  const response = await fetch(`${url}/api/projects/demo/canvas`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.deepEqual(saved.prototypes[prototype.id].frames.desktop, { x: 120, y: 80 });
  const after = await (await fetch(`${url}/api/projects/demo`)).json();
  const reloaded = resolveLayout(after.prototypes, after.canvas)[0];
  assert.deepEqual(reloaded.frames[0], {
    name: 'desktop',
    label: 'Desktop',
    width: 1440,
    height: 900,
    x: 120,
    y: 80,
    source: 'index.html',
  });
  assert.equal(reloaded.frames[1].x, 1600);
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
  assert.match(html, /id="archive-summary"/);
  assert.match(html, /id="archive-refresh"/);
  assert.match(html, /id="archive-notice"/);
  assert.match(html, /id="archive-warnings"/);
  assert.match(html, /id="archive-error"/);
  assert.match(html, /id="archive-empty"/);
  assert.match(html, /id="archive-list"/);
  assert.match(html, /Archived projects/);
  assert.match(html, /id="warnings"/);
  assert.match(html, /id="board"/);
  assert.match(html, /id="sheet-strip"/);
  assert.match(html, /class="lamp"/);
  assert.match(html, /id="task-dialog"/);
  assert.match(html, /id="task-form"/);
  assert.match(html, /id="task-title"/);
  assert.match(html, /id="task-description"/);
  assert.match(html, /id="task-status"/);
  assert.match(html, /id="task-priority"/);
  assert.match(html, /id="task-tags"/);
  assert.match(html, /id="task-delete-confirm"/);
  assert.match(html, /id="canvas-stage"/);
  assert.match(html, /id="canvas-stage"[^>]*role="region"/);
  assert.doesNotMatch(html, /id="board"[^>]*aria-live/);
  assert.doesNotMatch(html, /id="archive-list"[^>]*aria-live/);
  assert.match(html, /id="canvas-world"/);
  assert.match(html, /id="canvas-overlay"/);
  assert.match(html, /id="canvas-toolbar"/);
  assert.match(html, /id="canvas-zoom-in"/);
  assert.match(html, /id="canvas-zoom-out"/);
  assert.match(html, /id="canvas-zoom-reset"/);
  assert.match(html, /id="canvas-fit"/);
  assert.match(html, /id="canvas-reset-layout"/);
  assert.match(html, /Reset layout/);
  assert.match(html, /aria-label="Canvas controls"/);
  assert.match(html, /id="canvas-message"/);
  assert.match(html, /id="canvas-hint"/);
  assert.match(html, /id="canvas-save"/);
  assert.match(html, /id="canvas-save-retry"/);
  assert.match(html, /role="status"/);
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
  assert.match(styles, /\.task-dialog\s*\{/);
  assert.match(styles, /\.btn-primary\s*\{/);
  assert.match(styles, /body\.is-canvas/);
  assert.match(styles, /\.canvas-stage\s*\{/);
  assert.match(styles, /\.canvas-frame\s*\{/);
  assert.match(styles, /\.canvas-overlay\s*\{/);
  assert.match(styles, /\.is-navigating\s+\.canvas-overlay/);
  assert.match(styles, /\.canvas-frame\s+iframe\s*\{[^}]*pointer-events:\s*none/);
  assert.match(styles, /\.canvas-frame\.is-interacting[^}]*pointer-events:\s*auto/);
  assert.match(styles, /--grid-cell/);
  assert.match(styles, /\.canvas-save\.is-error/);
  assert.match(styles, /\.frame-menu-btn\s*\{/);
  assert.match(styles, /\.canvas-frame\.is-menu-open\s+\.canvas-frame-label\s*\{[^}]*overflow:\s*visible/);
  assert.match(styles, /\.frame-menu-sep\s*\{/);
  assert.match(styles, /\.tool-btn:disabled\s*\{/);
  assert.match(styles, /\.canvas-message\.is-passive/);
  assert.match(styles, /\.archive-item\s*\{/);
  assert.match(styles, /\.archive-confirm\s*\{/);
  assert.match(styles, /\.archive-row-error\s*\{/);
  assert.doesNotMatch(styles, /font-size:\s*9px/);
  assert.doesNotMatch(styles, /placeholder-project/);
  assert.match(styles, /@media \(max-width: 860px\)/);
  assert.doesNotMatch(styles, /@import\s+(?:url\()?\s*["']?https?:/i);
  assert.doesNotMatch(styles, /url\(\s*["']?https?:/i);
  assert.match(styles, /@font-face\s*\{[^}]*url\("\/fonts\/space-grotesk\.woff2"\)/);
  for (const font of [
    'space-grotesk.woff2',
    'ibm-plex-sans.woff2',
    'ibm-plex-mono-400.woff2',
    'ibm-plex-mono-500.woff2',
  ]) {
    const fontResponse = await fetch(`${url}/fonts/${font}`);
    assert.equal(fontResponse.status, 200, font);
    assert.match(fontResponse.headers.get('content-type'), /font\/woff2/);
  }
  for (const license of ['OFL-SpaceGrotesk.txt', 'OFL-IBMPlexSans.txt', 'OFL-IBMPlexMono.txt']) {
    const licenseResponse = await fetch(`${url}/fonts/${license}`);
    assert.equal(licenseResponse.status, 200, license);
  }

  const app = await fetch(`${url}/app.js`);
  assert.equal(app.status, 200);
  assert.match(app.headers.get('content-type'), /javascript/);
  const appSource = await app.text();
  assert.match(appSource, /from '\/api\.js'/);
  assert.match(appSource, /from '\/board\.js'/);
  assert.match(appSource, /from '\/task-form\.js'/);
  assert.match(appSource, /from '\/canvas\.js'/);
  assert.match(appSource, /from '\/archive\.js'/);
  assert.match(appSource, /getArchives/);
  assert.match(appSource, /restoreArchive/);
  assert.match(appSource, /archiveDownloadUrl/);
  assert.match(appSource, /Archived projects|No archives yet/);
  assert.match(appSource, /Restore project/);
  assert.match(appSource, /Restoring…/);
  assert.match(appSource, /loadArchives/);
  assert.match(appSource, /createCanvasView/);
  assert.match(appSource, /canvasView\.update/);
  assert.match(appSource, /onSaveCanvas/);
  assert.match(appSource, /saveCanvas/);
  assert.match(appSource, /createTask/);
  assert.match(appSource, /updateTask/);
  assert.match(appSource, /deleteTask/);
  assert.match(appSource, /New task/);
  assert.match(appSource, /Task detail/);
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
  assert.match(apiSource, /export function createTask/);
  assert.match(apiSource, /export function updateTask/);
  assert.match(apiSource, /export function deleteTask/);
  assert.match(apiSource, /export function saveCanvas/);
  assert.match(apiSource, /export function getArchives/);
  assert.match(apiSource, /export function restoreArchive/);
  assert.match(apiSource, /\/api\/archives\/restore/);
  assert.match(apiSource, /\/canvas`/);

  const archiveHelper = await fetch(`${url}/archive.js`);
  assert.equal(archiveHelper.status, 200);
  assert.match(archiveHelper.headers.get('content-type'), /javascript/);
  const archiveSource = await archiveHelper.text();
  assert.match(archiveSource, /export function archiveDownloadUrl/);
  assert.match(archiveSource, /export function sortArchives/);
  assert.match(archiveSource, /export function formatArchiveDate/);
  assert.match(archiveSource, /export function formatBytes/);

  const form = await fetch(`${url}/task-form.js`);
  assert.equal(form.status, 200);
  assert.match(form.headers.get('content-type'), /javascript/);
  const formSource = await form.text();
  assert.match(formSource, /export function parseTags/);
  assert.match(formSource, /export function validateTaskForm/);

  const board = await fetch(`${url}/board.js`);
  assert.equal(board.status, 200);
  const boardSource = await board.text();
  for (const label of ['Todo', 'Doing', 'Done', 'Blocked']) {
    assert.match(boardSource, new RegExp(label));
  }

  const canvas = await fetch(`${url}/canvas.js`);
  assert.equal(canvas.status, 200);
  assert.match(canvas.headers.get('content-type'), /javascript/);
  const canvasSource = await canvas.text();
  assert.match(canvasSource, /from '\.\/frame-presets\.js'/);
  const framePresets = await fetch(`${url}/frame-presets.js`);
  assert.equal(framePresets.status, 200);
  const framePresetsSource = await framePresets.text();
  assert.match(framePresetsSource, /export const FRAME_PRESETS/);
  assert.match(canvasSource, /export function resolveLayout/);
  assert.match(canvasSource, /export function fitBounds/);
  assert.match(canvasSource, /addEventListener\('wheel'/);
  assert.match(canvasSource, /addEventListener\('pointerdown'/);
  assert.match(canvasSource, /allow-scripts allow-forms allow-modals allow-popups/);
  assert.match(canvasSource, /mobile\.html/);
  assert.match(canvasSource, /ResizeObserver/);
  assert.match(canvasSource, /export function gridMetrics/);
  assert.match(canvasSource, /export function buildCanvasPayload/);
  assert.match(canvasSource, /export function centerViewport/);
  assert.match(canvasSource, /export function resetAllFramePositions/);
  assert.match(canvasSource, /export function resetFramePosition/);
  assert.match(canvasSource, /is-passive/);
  assert.match(canvasSource, /No prototypes yet/);
  assert.match(canvasSource, /frame-menu-btn/);
  assert.match(canvasSource, /Reset position/);
  assert.match(canvasSource, /frame-reset-item/);
  assert.match(canvasSource, /canvas-reset-layout/);
  assert.match(canvasSource, /handleResetLayout/);
  assert.match(canvasSource, /SAVE_DEBOUNCE_MS/);
  assert.match(canvasSource, /onSaveCanvas/);
  assert.match(canvasSource, /keepalive:\s*true/);
  assert.match(apiSource, /keepalive/);

  // Canvas comments UI wiring.
  assert.match(html, /id="canvas-comment-toggle"/);
  assert.match(html, /id="canvas-comment-toggle"[\s\S]*?aria-pressed="false"/);
  assert.match(html, /id="comment-count"/);
  assert.match(html, /id="comment-dialog"/);
  assert.match(html, /id="comment-form"/);
  assert.match(html, /id="comment-body"/);
  assert.match(html, /id="comment-panel"/);
  assert.match(styles, /\.canvas-pin\s*\{/);
  assert.match(styles, /\.canvas-pin\.is-resolved/);
  assert.match(styles, /\.comment-panel\s*\{/);
  assert.match(styles, /has-interaction\s+\.canvas-pin/);
  assert.match(canvasSource, /canvas-pin/);
  assert.match(canvasSource, /comment-panel/);
  assert.match(canvasSource, /onLoadComments/);
  assert.match(canvasSource, /onCreateComment/);
  assert.match(canvasSource, /onUpdateComment/);
  assert.match(canvasSource, /onDeleteComment/);
  assert.match(canvasSource, /anchorToWorld/);
  assert.match(apiSource, /export function getComments/);
  assert.match(apiSource, /export function createComment/);
  assert.match(apiSource, /export function updateComment/);
  assert.match(apiSource, /export function deleteComment/);
  assert.match(appSource, /getComments/);
  assert.match(appSource, /createComment/);
  assert.match(appSource, /updateComment/);
  assert.match(appSource, /deleteComment/);

  // Theme toggle wiring.
  assert.match(html, /<meta name="color-scheme" content="dark light" \/>/);
  assert.match(html, /<script src="\/theme-init\.js"><\/script>\s*<link rel="stylesheet" href="\/styles\.css" \/>/);
  assert.match(html, /id="theme-toggle"/);
  assert.match(html, /id="theme-toggle-label"/);
  assert.match(html, /class="theme-icon theme-icon-sun"/);
  assert.match(html, /class="theme-icon theme-icon-moon"/);
  assert.match(styles, /:root\[data-theme="light"\]\s*\{[^}]*color-scheme:\s*light/);
  assert.match(styles, /\.theme-toggle\s*\{/);
  assert.match(appSource, /from '\/theme\.js'/);
  assert.match(appSource, /wireTheme\(\)/);
  assert.match(appSource, /prefers-color-scheme: light/);
  assert.match(appSource, /taskvas\.theme|THEME_STORAGE_KEY/);

  const theme = await fetch(`${url}/theme.js`);
  assert.equal(theme.status, 200);
  assert.match(theme.headers.get('content-type'), /javascript/);
  const themeSource = await theme.text();
  assert.match(themeSource, /export function resolveTheme/);
  assert.match(themeSource, /export function applyTheme/);
  assert.match(themeSource, /export function nextTheme/);

  const themeInit = await fetch(`${url}/theme-init.js`);
  assert.equal(themeInit.status, 200);
  assert.match(themeInit.headers.get('content-type'), /javascript/);
  const themeInitSource = await themeInit.text();
  assert.match(themeInitSource, /taskvas\.theme/);
  assert.match(themeInitSource, /prefers-color-scheme: light/);
  assert.match(themeInitSource, /dataset\.theme/);
});

test('comment helpers clamp anchors, compute pin world positions, and format threads', () => {
  assert.equal(clampUnit(-2), 0);
  assert.equal(clampUnit(0.42), 0.42);
  assert.equal(clampUnit(9), 1);
  assert.equal(clampUnit('nope'), 0);
  assert.deepEqual(normalizeAnchor({ x: 1.4, y: -0.2 }), { x: 1, y: 0 });
  assert.deepEqual(normalizeAnchor(null), { x: 0, y: 0 });

  const frame = { x: 100, y: 50, width: 1440, height: 900 };
  assert.deepEqual(anchorToWorld(frame, { x: 0.5, y: 0.5 }), { x: 820, y: 500 });
  const mobilePoint = anchorToWorld({ x: 0, y: 0, width: 390, height: 844 }, { x: 0.5, y: 0.82 });
  assert.equal(mobilePoint.x, 195);
  assert.ok(Math.abs(mobilePoint.y - 692.08) < 1e-9);
  assert.deepEqual(worldToAnchor(frame, { x: 820, y: 500 }), { x: 0.5, y: 0.5 });
  assert.deepEqual(worldToAnchor(frame, { x: -500, y: 99999 }), { x: 0, y: 1 });
  assert.deepEqual(frameLabelFor('desktop'), 'Desktop');
  assert.deepEqual(frameLabelFor('mobile'), 'Mobile');
  assert.equal(frameLabelFor('unknown'), 'unknown');

  const comments = [
    { id: 'C-0010', status: 'open', body: 'Ten' },
    { id: 'C-0002', status: 'resolved', body: 'Two' },
    { id: 'C-0001', status: 'open', body: 'One' },
  ];
  assert.deepEqual(
    sortComments(comments).map((comment) => comment.id),
    ['C-0001', 'C-0002', 'C-0010']
  );
  assert.equal(openCommentCount(comments), 2);
  assert.equal(openCommentCount([]), 0);

  const valid = validateCommentBody('  Halo  ');
  assert.deepEqual(valid, { ok: true, value: 'Halo' });
  assert.equal(validateCommentBody('   ').ok, false);
  assert.equal(validateCommentBody('x'.repeat(MAX_COMMENT_BODY + 1)).ok, false);
  assert.equal(validateCommentBody('x'.repeat(MAX_COMMENT_BODY)).ok, true);
  assert.equal(validateCommentBody(null).ok, false);
  assert.match(validateCommentBody('', 'Reply').error, /^Reply cannot be empty/);

  const long = 'a'.repeat(200);
  const label = commentPinLabel({ id: 'C-0001', body: long });
  assert.match(label, /^Komentar C-0001: /);
  assert.ok(label.length < long.length);
  assert.equal(commentPinLabel({ id: 'C-0002', body: '  Rapikan   spacing  ' }), 'Komentar C-0002: Rapikan spacing');
  assert.equal(commentPinLabel(null), 'Komentar C-0000: ');

  const now = Date.parse('2026-12-25T10:10:00.000Z');
  assert.equal(formatCommentTime('2026-12-25T10:09:40.000Z', now), 'just now');
  assert.equal(formatCommentTime('2026-12-25T10:05:00.000Z', now), '5m ago');
  assert.equal(formatCommentTime('2026-12-25T08:10:00.000Z', now), '2h ago');
  assert.equal(formatCommentTime('2026-12-23T10:10:00.000Z', now), '2d ago');
  assert.equal(formatCommentTime('2026-10-01T10:10:00.000Z', now), '2026-10-01');
  assert.equal(formatCommentTime('not a date', now), '');
  assert.equal(formatCommentTime('2026-12-25T10:05:00.000Z', '2026-12-25T10:10:00.000Z'), '5m ago');

  const first = { id: 'C-0001', status: 'open', body: 'One' };
  const second = { id: 'C-0002', status: 'open', body: 'Two' };
  const updated = { ...first, status: 'resolved' };
  assert.deepEqual(
    replaceComment([first, second], updated).map((comment) => [comment.id, comment.status]),
    [
      ['C-0001', 'resolved'],
      ['C-0002', 'open'],
    ]
  );
  assert.deepEqual(
    replaceComment([first], second).map((comment) => comment.id),
    ['C-0001', 'C-0002']
  );
  assert.deepEqual(removeCommentFromList([first, second], 'C-0001').map((comment) => comment.id), ['C-0002']);
  assert.deepEqual(extractCommentList({ comments: [first] }), [first]);
  assert.deepEqual(extractCommentList([second]), [second]);
  assert.deepEqual(extractCommentList(null), []);
  assert.deepEqual(extractCommentList({}), []);
});
