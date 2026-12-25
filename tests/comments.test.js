import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { archiveProject, restoreArchive } from '../src/archive.js';
import {
  addComment,
  commentsFilePath,
  defaultComments,
  getComment,
  listComments,
  loadComments,
  removeComment,
  updateComment,
  validateCommentsFile,
} from '../src/comments.js';
import { doctorHub } from '../src/doctor.js';
import { linkProject } from '../src/projects.js';
import { startServer } from '../src/server.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

const T0 = new Date('2026-12-25T10:00:00.000Z');
const T1 = new Date('2026-12-25T10:05:00.000Z');
const T2 = new Date('2026-12-25T10:10:00.000Z');
const PROTOTYPE_ID = 'T-0001/landing';

function setup(t) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project' });
  return { root, hub, work, projectDir: path.join(hub, 'projects', 'demo') };
}

function commentInput(overrides = {}) {
  return {
    prototypeId: PROTOTYPE_ID,
    frame: 'desktop',
    anchor: { x: 0.42, y: 0.18 },
    body: 'Spacing antara hero heading dan CTA terlalu rapat.',
    ...overrides,
  };
}

function readStored(hub) {
  return JSON.parse(fs.readFileSync(commentsFilePath(hub, 'demo'), 'utf8'));
}

test('addComment writes comments.json atomically with defaults and monotonic IDs', (t) => {
  const { hub, projectDir } = setup(t);
  assert.equal(fs.existsSync(commentsFilePath(hub, 'demo')), false);
  assert.deepEqual(loadComments(hub, 'demo'), { comments: [], warnings: [] });
  assert.deepEqual(defaultComments(), { version: 1, nextId: 1, comments: [] });

  const first = addComment(
    hub,
    'demo',
    commentInput({ body: '  Tombol CTA kurang kontras  ' }),
    { now: T0 }
  );
  assert.deepEqual(first, {
    id: 'C-0001',
    prototypeId: PROTOTYPE_ID,
    frame: 'desktop',
    anchor: { x: 0.42, y: 0.18 },
    body: 'Tombol CTA kurang kontras',
    author: 'human',
    status: 'open',
    createdAt: T0.toISOString(),
    updatedAt: T0.toISOString(),
    replies: [],
  });
  const stored = readStored(hub);
  assert.deepEqual(stored, { version: 1, nextId: 2, comments: [first] });
  assert.ok(fs.existsSync(path.join(projectDir, 'comments.json')));
  assert.equal(fs.readdirSync(projectDir).some((name) => name.endsWith('.tmp')), false);

  const second = addComment(
    hub,
    'demo',
    commentInput({ author: 'agent', anchor: { x: 1.4, y: -0.3 }, frame: 'mobile' }),
    { now: T1 }
  );
  assert.equal(second.id, 'C-0002');
  assert.equal(second.author, 'agent');
  assert.deepEqual(second.anchor, { x: 1, y: 0 });
  assert.equal(second.frame, 'mobile');

  // Reply IDs are monotonic per comment and bump updatedAt.
  const replied = updateComment(
    hub,
    'demo',
    'C-0001',
    { reply: { body: '  Sudah diperbaiki di index.html.  ', author: 'agent' } },
    { now: T1 }
  );
  assert.equal(replied.replies.length, 1);
  assert.deepEqual(replied.replies[0], {
    id: 'C-0001-R1',
    author: 'agent',
    body: 'Sudah diperbaiki di index.html.',
    createdAt: T1.toISOString(),
  });
  assert.equal(replied.updatedAt, T1.toISOString());
  assert.equal(replied.createdAt, T0.toISOString());

  const repliedAgain = updateComment(
    hub,
    'demo',
    'C-0001',
    { reply: { body: 'Ditambah state hover.' } },
    { now: T2 }
  );
  assert.equal(repliedAgain.replies.length, 2);
  assert.equal(repliedAgain.replies[1].id, 'C-0001-R2');
  assert.equal(repliedAgain.replies[1].author, 'human');

  const resolved = updateComment(hub, 'demo', 'C-0001', { status: 'resolved' }, { now: T2 });
  assert.equal(resolved.status, 'resolved');
  assert.equal(resolved.updatedAt, T2.toISOString());
  const reopened = updateComment(hub, 'demo', 'C-0001', { status: 'open' }, { now: T2 });
  assert.equal(reopened.status, 'open');
  assert.equal(reopened.replies.length, 2);

  const edited = updateComment(
    hub,
    'demo',
    'C-0001',
    { body: '  Kopi baru  ', status: 'resolved' },
    { now: T2 }
  );
  assert.equal(edited.body, 'Kopi baru');
  assert.equal(edited.status, 'resolved');
});

test('deleted comment IDs are never reused', (t) => {
  const { hub } = setup(t);
  addComment(hub, 'demo', commentInput(), { now: T0 });
  const second = addComment(hub, 'demo', commentInput({ body: 'Kedua' }), { now: T1 });
  const removed = removeComment(hub, 'demo', second.id);
  assert.equal(removed.id, 'C-0002');
  const third = addComment(hub, 'demo', commentInput({ body: 'Ketiga' }), { now: T2 });
  assert.equal(third.id, 'C-0003');
  const stored = readStored(hub);
  assert.equal(stored.nextId, 4);
  assert.deepEqual(
    stored.comments.map((comment) => comment.id),
    ['C-0001', 'C-0003']
  );
});

test('listComments and getComment filter status, prototype, and reject unknown IDs', (t) => {
  const { hub } = setup(t);
  const first = addComment(hub, 'demo', commentInput(), { now: T0 });
  const second = addComment(
    hub,
    'demo',
    commentInput({ prototypeId: 'T-0002/landing', frame: 'tablet', body: 'Tablet note' }),
    { now: T1 }
  );
  updateComment(hub, 'demo', second.id, { status: 'resolved' }, { now: T2 });

  assert.deepEqual(
    listComments(hub, 'demo').map((comment) => comment.id),
    ['C-0001', 'C-0002']
  );
  assert.deepEqual(
    listComments(hub, 'demo', { status: 'open' }).map((comment) => comment.id),
    ['C-0001']
  );
  assert.deepEqual(
    listComments(hub, 'demo', { status: 'resolved' }).map((comment) => comment.id),
    ['C-0002']
  );
  assert.deepEqual(
    listComments(hub, 'demo', { prototypeId: 'T-0002/landing' }).map((comment) => comment.id),
    ['C-0002']
  );
  assert.deepEqual(listComments(hub, 'demo', { status: 'open', prototypeId: 'T-0002/landing' }), []);
  assert.equal(getComment(hub, 'demo', first.id).body, first.body);

  assert.throws(() => getComment(hub, 'demo', 'C-9999'), (error) => error.status === 404);
  assert.throws(() => getComment(hub, 'demo', 'nope'), (error) => error.status === 400);
  assert.throws(() => listComments(hub, 'demo', { status: 'archived' }), (error) => error.status === 400);
  assert.throws(
    () => listComments(hub, 'demo', { prototypeId: 'nope' }),
    (error) => error.status === 400
  );
  assert.throws(() => updateComment(hub, 'demo', 'C-9999', { status: 'resolved' }), (error) => error.status === 404);
  assert.throws(() => removeComment(hub, 'demo', 'C-9999'), (error) => error.status === 404);
});

test('comment validation rejects bad input with 400 errors', (t) => {
  const { hub } = setup(t);
  const badInputs = [
    { prototypeId: 'T-0001' },
    { prototypeId: 'bad/landing' },
    { prototypeId: 'T-0001/' },
    { prototypeId: 'T-0001/../escape' },
    { frame: 'watch' },
    { anchor: { x: 'left', y: 0.5 } },
    { anchor: { x: Number.POSITIVE_INFINITY, y: 0.5 } },
    { anchor: { x: 0.5, y: 0.5, z: 1 } },
    { anchor: { x: 0.5 } },
    { body: '   ' },
    { body: 'x'.repeat(2001) },
    { body: 123 },
    { author: 'robot' },
    { extra: true },
  ];
  for (const bad of badInputs) {
    assert.throws(
      () => addComment(hub, 'demo', commentInput(bad)),
      (error) => error.status === 400,
      JSON.stringify(bad)
    );
  }
  assert.throws(() => addComment(hub, 'demo', {}), (error) => error.status === 400);
  assert.throws(() => addComment(hub, 'missing', commentInput()), (error) => error.status === 404);

  const comment = addComment(hub, 'demo', commentInput({ body: 'x'.repeat(2000) }));
  assert.equal(comment.body.length, 2000);
  assert.throws(
    () => updateComment(hub, 'demo', comment.id, {}),
    (error) => error.status === 400 && /No fields/.test(error.message)
  );
  assert.throws(
    () => updateComment(hub, 'demo', comment.id, { color: 'red' }),
    (error) => error.status === 400
  );
  assert.throws(
    () => updateComment(hub, 'demo', comment.id, { status: 'done' }),
    (error) => error.status === 400
  );
  assert.throws(
    () => updateComment(hub, 'demo', comment.id, { reply: { body: '   ' } }),
    (error) => error.status === 400
  );
  assert.throws(
    () => updateComment(hub, 'demo', comment.id, { reply: { body: 'x', author: 'human', extra: 1 } }),
    (error) => error.status === 400
  );
  assert.throws(() => updateComment(hub, 'demo', 'nope', { status: 'resolved' }), (error) => error.status === 400);
});

test('corrupt comments.json does not crash reads and is reported by doctor', (t) => {
  const { hub, projectDir } = setup(t);
  const file = path.join(projectDir, 'comments.json');
  fs.writeFileSync(file, '{ broken');
  assert.equal(loadComments(hub, 'demo').warnings.length, 1);
  assert.match(loadComments(hub, 'demo').warnings[0].message, /Invalid comments\.json/);
  assert.throws(() => listComments(hub, 'demo'), (error) => error.status === 500 && /Invalid comments\.json/.test(error.message));
  assert.throws(() => addComment(hub, 'demo', commentInput()), (error) => error.status === 500);

  let report = doctorHub(hub);
  assert.equal(report.ok, false);
  assert.ok(
    report.issues.some(
      (issue) =>
        issue.code === 'invalid-comments' &&
        issue.file === 'comments.json' &&
        /comments\.json/.test(issue.message)
    )
  );

  fs.writeFileSync(
    file,
    JSON.stringify({ version: 1, nextId: 1, comments: [{ id: 'bad' }] })
  );
  report = doctorHub(hub);
  assert.equal(report.ok, false);
  assert.ok(report.issues.some((issue) => issue.code === 'invalid-comments'));
  assert.equal(validateCommentsFile(defaultComments()).comments.length, 0);
});

test('valid comments with missing prototype folders are accepted by the store and doctor', (t) => {
  const { hub, projectDir } = setup(t);
  const doc = {
    version: 1,
    nextId: 2,
    comments: [
      {
        id: 'C-0001',
        prototypeId: PROTOTYPE_ID,
        frame: 'desktop',
        anchor: { x: 0.5, y: 0.5 },
        body: 'Prototype will be regenerated later.',
        author: 'human',
        status: 'open',
        createdAt: T0.toISOString(),
        updatedAt: T0.toISOString(),
        replies: [],
      },
    ],
  };
  fs.writeFileSync(path.join(projectDir, 'comments.json'), JSON.stringify(doc));
  assert.deepEqual(listComments(hub, 'demo'), doc.comments);
  assert.deepEqual(doctorHub(hub), { hubDir: hub, ok: true, issues: [] });
  assert.equal(fs.existsSync(path.join(projectDir, 'prototypes', 'T-0001', 'landing')), false);
});

async function withServer(t) {
  const { root, hub, work } = setup(t);
  const instance = await startServer({ hubDir: hub, port: 0 });
  t.after(() => instance.close());
  return { root, hub, work, url: instance.url };
}

function jsonRequest(url, method, body, headers = {}) {
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('HTTP comments API: CRUD, filters, validation, status codes', async (t) => {
  const { url, hub } = await withServer(t);

  const empty = await fetch(`${url}/api/projects/demo/comments`);
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { comments: [] });

  const created = await jsonRequest(`${url}/api/projects/demo/comments`, 'POST', commentInput());
  assert.equal(created.status, 201);
  const comment = await created.json();
  assert.equal(comment.id, 'C-0001');
  assert.equal(comment.author, 'human');
  assert.equal(comment.status, 'open');

  const second = await jsonRequest(
    `${url}/api/projects/demo/comments`,
    'POST',
    commentInput({ prototypeId: 'T-0002/landing', body: 'Mobile issue', frame: 'mobile' })
  );
  assert.equal(second.status, 201);
  const secondComment = await second.json();

  const reply = await jsonRequest(`${url}/api/projects/demo/comments/${comment.id}`, 'PATCH', {
    reply: { body: 'Fixed in CSS.', author: 'agent' },
  });
  assert.equal(reply.status, 200);
  const replied = await reply.json();
  assert.equal(replied.replies.length, 1);
  assert.equal(replied.replies[0].id, 'C-0001-R1');

  const resolved = await jsonRequest(`${url}/api/projects/demo/comments/${comment.id}`, 'PATCH', {
    status: 'resolved',
  });
  assert.equal(resolved.status, 200);
  assert.equal((await resolved.json()).status, 'resolved');

  const openList = await (await fetch(`${url}/api/projects/demo/comments?status=open`)).json();
  assert.deepEqual(openList.comments.map((entry) => entry.id), [secondComment.id]);
  const byProto = await (
    await fetch(`${url}/api/projects/demo/comments?prototypeId=T-0001%2Flanding`)
  ).json();
  assert.deepEqual(byProto.comments.map((entry) => entry.id), ['C-0001']);
  const all = await (await fetch(`${url}/api/projects/demo/comments`)).json();
  assert.equal(all.comments.length, 2);

  const badStatus = await fetch(`${url}/api/projects/demo/comments?status=bogus`);
  assert.equal(badStatus.status, 400);
  const allStatus = await fetch(`${url}/api/projects/demo/comments?status=all`);
  assert.equal(allStatus.status, 400);
  const badCreate = await jsonRequest(`${url}/api/projects/demo/comments`, 'POST', { body: 'x' });
  assert.equal(badCreate.status, 400);
  const badBody = await jsonRequest(`${url}/api/projects/demo/comments`, 'POST', '{ broken');
  assert.equal(badBody.status, 400);
  const plain = await fetch(`${url}/api/projects/demo/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(commentInput()),
  });
  assert.equal(plain.status, 415);
  const wrongMethod = await jsonRequest(`${url}/api/projects/demo/comments`, 'PUT', {});
  assert.equal(wrongMethod.status, 405);
  const wrongItemMethod = await fetch(`${url}/api/projects/demo/comments/C-0001`);
  assert.equal(wrongItemMethod.status, 405);
  const missingProject = await fetch(`${url}/api/projects/ghost/comments`);
  assert.equal(missingProject.status, 404);
  const missingComment = await jsonRequest(`${url}/api/projects/demo/comments/C-0099`, 'PATCH', {
    status: 'resolved',
  });
  assert.equal(missingComment.status, 404);
  const invalidId = await fetch(`${url}/api/projects/demo/comments/nope`, { method: 'DELETE' });
  assert.equal(invalidId.status, 400);
  const traversal = await fetch(`${url}/api/projects/..%2Fescape/comments`);
  assert.ok([400, 404].includes(traversal.status));

  const removed = await fetch(`${url}/api/projects/demo/comments/${comment.id}`, { method: 'DELETE' });
  assert.equal(removed.status, 200);
  const removedBody = await removed.json();
  assert.equal(removedBody.ok, true);
  assert.equal(removedBody.comment.id, comment.id);
  const afterDelete = await fetch(`${url}/api/projects/demo/comments`);
  assert.deepEqual((await afterDelete.json()).comments.map((entry) => entry.id), [secondComment.id]);

  // Corrupt file: API returns a clear error and the server stays up.
  fs.writeFileSync(commentsFilePath(hub, 'demo'), '{ broken');
  const corrupt = await fetch(`${url}/api/projects/demo/comments`);
  assert.equal(corrupt.status, 500);
  const corruptBody = await corrupt.json();
  assert.match(corruptBody.error, /Invalid comments\.json/);
  const health = await fetch(`${url}/api/health`);
  assert.equal(health.status, 200);
  const corruptCreate = await jsonRequest(`${url}/api/projects/demo/comments`, 'POST', commentInput());
  assert.equal(corruptCreate.status, 500);
});

test('comment CLI: add, list, reply, resolve, reopen, json output, help', (t) => {
  const { hub, work, root } = setup(t);
  const cli = (args, options = {}) => runCli(args, { cwd: work, hub, ...options });

  const help = cli(['help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /comment list/);
  assert.match(help.stdout, /comment add/);
  assert.match(help.stdout, /comment reply/);
  assert.match(help.stdout, /comment resolve/);
  assert.match(help.stdout, /comment reopen/);

  const add = cli([
    'comment',
    'add',
    'Tombol CTA kurang kontras',
    '--prototype',
    PROTOTYPE_ID,
    '--frame',
    'mobile',
    '--x',
    '0.5',
    '--y',
    '0.82',
  ]);
  assert.equal(add.status, 0, add.stderr);
  assert.match(add.stdout, /Added C-0001/);

  const addJson = cli(
    [
      '--project',
      'demo',
      'comment',
      'add',
      'Catatan kedua di desktop',
      '--prototype',
      PROTOTYPE_ID,
      '--frame',
      'desktop',
      '--x',
      '0.1',
      '--y',
      '0.2',
      '--json',
    ],
    { cwd: root }
  );
  assert.equal(addJson.status, 0, addJson.stderr);
  const created = JSON.parse(addJson.stdout);
  assert.equal(created.id, 'C-0002');
  assert.equal(created.author, 'agent');
  assert.equal(created.anchor.x, 0.1);

  const list = cli(['comment', 'list']);
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /C-0001\s+open\s+T-0001\/landing\s+mobile/);
  assert.match(list.stdout, /C-0002\s+open/);
  assert.match(list.stdout, /agent/);

  const listJson = cli(['comment', 'list', '--project', 'demo', '--status', 'open', '--json']);
  assert.equal(listJson.status, 0, listJson.stderr);
  const listed = JSON.parse(listJson.stdout);
  assert.equal(listed.length, 2);
  assert.ok(Array.isArray(listed));

  const filtered = cli([
    'comment',
    'list',
    '--prototype',
    PROTOTYPE_ID,
    '--status',
    'all',
    '--json',
  ]);
  assert.equal(filtered.status, 0, filtered.stderr);
  assert.equal(JSON.parse(filtered.stdout).length, 2);

  const reply = cli(['comment', 'reply', 'C-0001', 'Sudah diganti ke primary-700', '--json']);
  assert.equal(reply.status, 0, reply.stderr);
  const replied = JSON.parse(reply.stdout);
  assert.equal(replied.replies[0].id, 'C-0001-R1');
  assert.equal(replied.replies[0].author, 'agent');

  const resolve = cli(['comment', 'resolve', 'C-0001', '--json']);
  assert.equal(resolve.status, 0, resolve.stderr);
  assert.equal(JSON.parse(resolve.stdout).status, 'resolved');

  const open = cli(['comment', 'list', '--status', 'open', '--json']);
  assert.equal(open.status, 0, open.stderr);
  assert.deepEqual(JSON.parse(open.stdout).map((entry) => entry.id), ['C-0002']);

  const reopen = cli(['comment', 'reopen', 'C-0001']);
  assert.equal(reopen.status, 0, reopen.stderr);
  assert.match(reopen.stdout, /Reopened C-0001/);

  const missing = cli(['comment', 'reply', 'C-0099', 'Halo']);
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /not found|C-0099/i);
  const invalid = cli(['comment', 'add', 'x', '--prototype', 'bad', '--frame', 'desktop', '--x', '0', '--y', '0']);
  assert.notEqual(invalid.status, 0);
  const noUsage = cli(['comment', 'add', 'x']);
  assert.notEqual(noUsage.status, 0);
  assert.match(noUsage.stderr, /Usage: taskvas comment add/);
  const unknown = cli(['comment', 'nope']);
  assert.notEqual(unknown.status, 0);
  assert.match(unknown.stderr, /Unknown "comment" subcommand/);
  const badCoord = cli(['comment', 'add', 'x', '--prototype', PROTOTYPE_ID, '--frame', 'desktop', '--x', 'nope', '--y', '0']);
  assert.notEqual(badCoord.status, 0);
  assert.match(badCoord.stderr, /Option --x/);
});

test('comments.json survives archive and restore and keeps doctor clean', (t) => {
  const { root, hub } = setup(t);
  addComment(hub, 'demo', commentInput(), { now: T0 });
  updateComment(hub, 'demo', 'C-0001', { reply: { body: 'Fixed', author: 'agent' } }, { now: T1 });

  assert.deepEqual(doctorHub(hub), { hubDir: hub, ok: true, issues: [] });

  const archived = archiveProject(hub, 'demo', {
    now: T0,
    snapshot: () => ({ ok: true, commit: null }),
  });
  assert.ok(archived.manifest.files.includes('comments.json'));
  assert.equal(fs.existsSync(path.join(hub, 'projects', 'demo')), false);

  const cleanHub = path.join(root, 'clean-hub');
  const restored = restoreArchive(cleanHub, archived.path, {
    now: T1,
    snapshot: () => ({ ok: true, commit: null }),
  });
  assert.equal(restored.slug, 'demo');
  const restoredPath = path.join(cleanHub, 'projects', 'demo', 'comments.json');
  assert.equal(fs.existsSync(restoredPath), true);
  const restoredComments = JSON.parse(fs.readFileSync(restoredPath, 'utf8'));
  assert.equal(restoredComments.comments.length, 1);
  assert.equal(restoredComments.comments[0].replies[0].body, 'Fixed');
  assert.deepEqual(doctorHub(cleanHub), { hubDir: cleanHub, ok: true, issues: [] });
});
