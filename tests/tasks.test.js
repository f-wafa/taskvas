import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { linkProject } from '../src/projects.js';
import {
  addTask,
  getTask,
  listTasks,
  nextTaskId,
  removeTask,
  updateTask,
  validateTask,
} from '../src/tasks.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

const T0 = new Date('2026-12-15T10:00:00.000Z');
const T1 = new Date('2026-12-15T12:30:00.000Z');

function setup(t) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo' });
  return { root, hub, work, projectDir: path.join(hub, 'projects', 'demo'), tasksDir: path.join(hub, 'projects', 'demo', 'tasks') };
}

test('addTask fills defaults, normalizes tags, and assigns sequential IDs', (t) => {
  const { hub, projectDir } = setup(t);
  const first = addTask(hub, 'demo', { title: '  Halaman login  ', tags: ['#UI', 'auth', 'ui'] }, { now: T0 });

  assert.deepEqual(first, {
    id: 'T-0001',
    title: 'Halaman login',
    description: '',
    status: 'todo',
    priority: 'medium',
    tags: ['ui', 'auth'],
    createdAt: T0.toISOString(),
    updatedAt: T0.toISOString(),
  });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(projectDir, 'tasks', 'T-0001.json'), 'utf8')), first);

  const second = addTask(
    hub,
    'demo',
    { title: 'Dashboard', priority: 'high', description: 'Grafik\r\nringkas', tags: ['ui'] },
    { now: T1 }
  );
  assert.equal(second.id, 'T-0002');
  assert.equal(second.priority, 'high');
  assert.equal(second.description, 'Grafik\nringkas');
  assert.equal(nextTaskId(hub, 'demo'), 'T-0003');
});

test('addTask rejects invalid input without writing a file', (t) => {
  const { hub, tasksDir } = setup(t);
  const badInputs = [
    [{}, /title is required/],
    [{ title: '   ' }, /title cannot be empty/],
    [{ title: 'x'.repeat(201) }, /title is too long/],
    [{ title: 'x', description: 5 }, /description must be a string/],
    [{ title: 'x', priority: 'urgent' }, /Invalid priority/],
    [{ title: 'x', tags: 'ui' }, /tags must be an array/],
    [{ title: 'x', tags: [' '] }, /tags cannot be empty/],
    [{ title: 'x', tags: ['#'] }, /tags cannot be empty/],
    [{ title: 'x', tags: [42] }, /tags must be strings/],
    [{ title: 'x', tags: ['a'.repeat(33)] }, /too long/],
    [{ title: 'x', status: 'done' }, /unknown field "status"/],
    [{ title: 'x', extra: true }, /unknown field "extra"/],
  ];
  for (const [input, pattern] of badInputs) {
    assert.throws(() => addTask(hub, 'demo', input), pattern, JSON.stringify(input));
  }
  assert.deepEqual(fs.readdirSync(tasksDir), []);
});

test('updateTask applies a partial patch, preserves createdAt, and bumps updatedAt', (t) => {
  const { hub, tasksDir } = setup(t);
  const created = addTask(hub, 'demo', { title: 'Halaman login' }, { now: T0 });

  const updated = updateTask(
    hub,
    'demo',
    created.id,
    { status: 'doing', priority: 'high', title: 'Login', tags: ['Auth'] },
    { now: T1 }
  );

  assert.equal(updated.id, 'T-0001');
  assert.equal(updated.title, 'Login');
  assert.equal(updated.status, 'doing');
  assert.equal(updated.priority, 'high');
  assert.deepEqual(updated.tags, ['auth']);
  assert.equal(updated.description, '');
  assert.equal(updated.createdAt, T0.toISOString());
  assert.equal(updated.updatedAt, T1.toISOString());
  assert.deepEqual(getTask(hub, 'demo', 'T-0001'), updated);

  assert.throws(() => updateTask(hub, 'demo', 'T-0001', {}), /No fields to update/);
  assert.throws(() => updateTask(hub, 'demo', 'T-0001', { id: 'T-0009' }), /unknown field "id"/);
  assert.throws(() => updateTask(hub, 'demo', 'T-0001', { createdAt: T0.toISOString() }), /unknown field "createdAt"/);
  assert.throws(() => updateTask(hub, 'demo', 'T-0001', { status: 'nope' }), /Invalid status/);
  assert.throws(() => updateTask(hub, 'demo', 'T-0001', { priority: 'urgent' }), /Invalid priority/);
  assert.deepEqual(getTask(hub, 'demo', 'T-0001'), updated);
  assert.equal(fs.readdirSync(tasksDir).filter((name) => name.endsWith('.tmp')).length, 0);
});

test('listTasks sorts by ID, filters by status, and reports broken files as warnings', (t) => {
  const { hub, tasksDir } = setup(t);
  addTask(hub, 'demo', { title: 'Satu' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Dua', priority: 'high' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Tiga' }, { now: T0 });
  updateTask(hub, 'demo', 'T-0002', { status: 'done' }, { now: T1 });

  fs.writeFileSync(path.join(tasksDir, 'T-0004.json'), '{ not json');
  fs.writeFileSync(
    path.join(tasksDir, 'T-0005.json'),
    JSON.stringify({
      id: 'T-0005',
      title: '',
      description: '',
      status: 'todo',
      priority: 'low',
      tags: [],
      createdAt: T0.toISOString(),
      updatedAt: T0.toISOString(),
    })
  );
  const mismatched = JSON.parse(fs.readFileSync(path.join(tasksDir, 'T-0001.json'), 'utf8'));
  mismatched.id = 'T-0007';
  fs.writeFileSync(path.join(tasksDir, 'T-0006.json'), JSON.stringify(mismatched));
  fs.writeFileSync(path.join(tasksDir, 'draft.json'), '{}');
  fs.writeFileSync(path.join(tasksDir, 'notes.txt'), 'ignore me');

  const all = listTasks(hub, 'demo');
  assert.deepEqual(all.tasks.map((task) => task.id), ['T-0001', 'T-0002', 'T-0003']);
  assert.deepEqual(all.warnings.map((warning) => warning.file).sort(), [
    'T-0004.json',
    'T-0005.json',
    'T-0006.json',
    'draft.json',
  ]);
  assert.match(all.warnings.find((warning) => warning.file === 'T-0004.json').message, /Invalid JSON/);
  assert.match(all.warnings.find((warning) => warning.file === 'T-0005.json').message, /title cannot be empty/);
  assert.match(all.warnings.find((warning) => warning.file === 'T-0006.json').message, /does not match the file name/);
  assert.match(all.warnings.find((warning) => warning.file === 'draft.json').message, /unexpected task file name/);

  assert.deepEqual(listTasks(hub, 'demo', { status: 'done' }).tasks.map((task) => task.id), ['T-0002']);
  assert.deepEqual(listTasks(hub, 'demo', { status: 'doing' }).tasks, []);
  assert.throws(() => listTasks(hub, 'demo', { status: 'nope' }), /Invalid status/);

  const next = addTask(hub, 'demo', { title: 'Empat' }, { now: T1 });
  assert.equal(next.id, 'T-0007');
});

test('task IDs stay monotonic after deletion and leftover prototypes', (t) => {
  const { hub, projectDir } = setup(t);
  addTask(hub, 'demo', { title: 'Satu' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Dua' }, { now: T0 });
  addTask(hub, 'demo', { title: 'Tiga' }, { now: T0 });
  removeTask(hub, 'demo', 'T-0003');

  fs.mkdirSync(path.join(projectDir, 'prototypes', 'T-0003', 'old-v1'), { recursive: true });
  const fourth = addTask(hub, 'demo', { title: 'Empat' }, { now: T0 });
  assert.equal(fourth.id, 'T-0004');

  removeTask(hub, 'demo', 'T-0004');
  const fifth = addTask(hub, 'demo', { title: 'Lima' }, { now: T0 });
  assert.equal(fifth.id, 'T-0005');
});

test('getTask and removeTask validate IDs and missing tasks', (t) => {
  const { hub } = setup(t);
  const created = addTask(hub, 'demo', { title: 'Hapus aku' }, { now: T0 });

  assert.throws(() => getTask(hub, 'demo', 'T-9999'), /Task T-9999 not found in project "demo"/);
  assert.throws(() => getTask(hub, 'demo', '1'), /Invalid task id/);
  assert.throws(() => getTask(hub, 'missing', 'T-0001'), /Project "missing" not found/);

  const removed = removeTask(hub, 'demo', created.id);
  assert.equal(removed.id, 'T-0001');
  assert.throws(() => getTask(hub, 'demo', 'T-0001'), /not found/);
});

test('validateTask is strict about shape and timestamps', () => {
  const valid = {
    id: 'T-0001',
    title: 'OK',
    description: '',
    status: 'todo',
    priority: 'low',
    tags: [],
    createdAt: T0.toISOString(),
    updatedAt: T0.toISOString(),
  };
  assert.deepEqual(validateTask(valid), valid);

  assert.throws(() => validateTask(null), /must be an object/);
  assert.throws(() => validateTask({ ...valid, id: '7' }), /invalid id/);
  assert.throws(() => validateTask({ ...valid, status: 'later' }), /Invalid status/);
  assert.throws(() => validateTask({ ...valid, createdAt: 'yesterday' }), /ISO date/);
  const { priority, ...missingPriority } = valid;
  assert.throws(() => validateTask(missingPriority), /missing field "priority"/);
  assert.throws(() => validateTask({ ...valid, extra: 1 }), /unknown field "extra"/);
});

test('CLI: task add, list, update work on the linked project', (t) => {
  const { root, hub, work, projectDir } = setup(t);
  const cli = (args, cwd = work) => runCli(args, { cwd, hub });

  const link = cli(['project', 'link', 'demo', '--name', 'Demo']);
  assert.equal(link.status, 0, link.stderr);

  const add = cli(['task', 'add', 'Halaman', 'login', '--priority', 'high', '--tag', '#UI', '--tag', 'auth', '--desc', 'Form login']);
  assert.equal(add.status, 0, add.stderr);
  assert.match(add.stdout, /Created T-0001: Halaman login/);

  const addSecond = cli(['task', 'add', 'Dashboard']);
  assert.equal(addSecond.status, 0, addSecond.stderr);
  assert.match(addSecond.stdout, /Created T-0002: Dashboard/);

  const list = cli(['task', 'list']);
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /T-0001\s+todo\s+high\s+Halaman login\s+#ui #auth/);
  assert.match(list.stdout, /T-0002\s+todo\s+medium\s+Dashboard/);

  const empty = cli(['task', 'list', '--status', 'doing']);
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /No tasks in project "demo"/);

  const update = cli(['task', 'update', 'T-0001', '--status', 'doing', '--tag', 'frontend']);
  assert.equal(update.status, 0, update.stderr);
  assert.match(update.stdout, /Updated T-0001: doing, high/);

  const doing = cli(['task', 'list', '--status', 'doing']);
  assert.match(doing.stdout, /T-0001\s+doing\s+high\s+Halaman login\s+#frontend/);
  assert.doesNotMatch(doing.stdout, /#ui|#auth/);
  assert.doesNotMatch(doing.stdout, /T-0002/);

  const stored = JSON.parse(fs.readFileSync(path.join(projectDir, 'tasks', 'T-0001.json'), 'utf8'));
  assert.equal(stored.description, 'Form login');
  assert.equal(stored.status, 'doing');

  const otherCwd = cli(['task', 'list', '--project', 'demo'], root);
  assert.equal(otherCwd.status, 0, otherCwd.stderr);
  assert.match(otherCwd.stdout, /T-0001/);
  const globalProject = cli(['--project', 'demo', 'task', 'list'], root);
  assert.equal(globalProject.status, 0, globalProject.stderr);
  assert.match(globalProject.stdout, /T-0001/);
  const globalProjectEquals = cli(['--project=demo', 'task', 'list'], root);
  assert.equal(globalProjectEquals.status, 0, globalProjectEquals.stderr);
  assert.match(globalProjectEquals.stdout, /T-0001/);
});

test('CLI: task errors are friendly and broken files show warnings', (t) => {
  const { hub, work, tasksDir } = setup(t);
  const cli = (args) => runCli(args, { cwd: work, hub });
  assert.equal(cli(['project', 'link', 'demo']).status, 0);

  assert.equal(cli(['task', 'add']).status, 1);
  assert.match(cli(['task', 'add', 'x', '--bogus', 'y']).stderr, /Unknown option --bogus/);
  assert.match(cli(['task', 'list', '--status', 'nope']).stderr, /Invalid status/);
  assert.match(cli(['task', 'list', '--project', 'missing']).stderr, /Project "missing" not found/);
  const unlinked = runCli(['task', 'list'], { cwd: path.dirname(work), hub });
  assert.equal(unlinked.status, 1);
  assert.match(unlinked.stderr, /No project is linked/);

  const swallowedFlag = cli(['task', 'add', 'foo', '--desc', '--priority', 'high']);
  assert.equal(swallowedFlag.status, 1);
  assert.match(swallowedFlag.stderr, /Option --desc requires a value/);
  assert.equal(cli(['task', 'list']).stdout.includes('foo'), false);
  assert.match(cli(['task', 'add', 'foo', '--project', '--priority', 'high']).stderr, /Option --project requires a value/);
  assert.match(cli(['--project', 'demo', 'archive']).stderr, /only valid for task commands/);

  assert.equal(cli(['task', 'add', 'Valid']).status, 0);
  assert.match(cli(['task', 'update', 'T-0001']).stderr, /Nothing to update/);
  assert.match(cli(['task', 'update', 'T-0001', '--status', 'nope']).stderr, /Invalid status/);
  assert.match(cli(['task', 'update', 'T-0001', '--priority', 'urgent']).stderr, /Invalid priority/);
  assert.match(cli(['task', 'update', 'T-9999', '--status', 'done']).stderr, /not found/);
  assert.match(cli(['task', 'update']).stderr, /Usage: taskvas task update/);

  fs.writeFileSync(path.join(tasksDir, 'T-0002.json'), '{ broken');
  const list = cli(['task', 'list']);
  assert.equal(list.status, 0);
  assert.match(list.stdout, /T-0001/);
  assert.match(list.stderr, /Warning: T-0002\.json: Invalid JSON/);
});
