import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  archiveProject,
  listArchives,
  restoreArchive,
  validateManifest,
  verifyArchiveFile,
} from '../src/archive.js';
import { linkProject, readProject } from '../src/projects.js';
import { addTask, listTasks, updateTask } from '../src/tasks.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

const T0 = new Date(2026, 11, 15, 10, 0, 0);
const CANVAS = {
  version: 1,
  prototypes: {
    'T-0001/login-v1': {
      frames: {
        desktop: { x: 42, y: 84 },
        tablet: { x: 1600, y: 0 },
        mobile: { x: 2440, y: 0 },
      },
    },
  },
};

function setup(t) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project', description: 'A demo' });
  addTask(hub, 'demo', { title: 'Login', tags: ['ui'] }, { now: T0 });
  addTask(hub, 'demo', { title: 'Dashboard', priority: 'high' }, { now: T0 });
  updateTask(hub, 'demo', 'T-0002', { status: 'done' }, { now: T0 });
  const protoDir = path.join(hub, 'projects', 'demo', 'prototypes', 'T-0001', 'login-v1');
  fs.mkdirSync(path.join(protoDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(protoDir, 'index.html'), '<!doctype html><html><body>login</body></html>');
  fs.writeFileSync(path.join(protoDir, 'mobile.html'), '<!doctype html><html><body>mobile</body></html>');
  fs.writeFileSync(path.join(protoDir, 'assets', 'style.css'), 'body{color:red}');
  fs.writeFileSync(path.join(hub, 'projects', 'demo', 'canvas.json'), `${JSON.stringify(CANVAS, null, 2)}\n`);
  return { root, hub, work, projectDir: path.join(hub, 'projects', 'demo') };
}

test('archiveProject writes zip + manifest, verifies, and removes active project', (t) => {
  const { hub, work, projectDir } = setup(t);
  const result = archiveProject(hub, 'demo', { note: 'Selesai & diserahkan', now: T0 });

  assert.equal(result.file, '2026/12/15/demo.zip');
  assert.equal(fs.existsSync(projectDir), false);
  assert.equal(fs.existsSync(path.join(hub, 'links.json')), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(hub, 'links.json'), 'utf8')), {});

  const entries = unzipSync(new Uint8Array(fs.readFileSync(result.path)));
  const manifest = JSON.parse(strFromU8(entries['archive.json']));
  assert.equal(manifest.format, 1);
  assert.equal(manifest.slug, 'demo');
  assert.equal(manifest.name, 'Demo Project');
  assert.equal(manifest.archivedAt, T0.toISOString());
  assert.equal(manifest.note, 'Selesai & diserahkan');
  assert.deepEqual(manifest.counts, { tasks: 2, done: 1, prototypes: 1 });
  assert.deepEqual(manifest.links, [work]);
  assert.deepEqual(manifest.files, [
    'canvas.json',
    'project.md',
    'prototypes/T-0001/login-v1/assets/style.css',
    'prototypes/T-0001/login-v1/index.html',
    'prototypes/T-0001/login-v1/mobile.html',
    'tasks/.next-id',
    'tasks/T-0001.json',
    'tasks/T-0002.json',
  ]);
  for (const file of manifest.files) assert.ok(entries[file], `zip must contain ${file}`);
  assert.deepEqual(verifyArchiveFile(result.path), manifest);
});

test('archiveProject uses collision suffix and never overwrites an existing zip', (t) => {
  const { hub } = setup(t);
  const first = archiveProject(hub, 'demo', { note: 'first', now: T0 });
  restoreArchive(hub, first.path);
  const second = archiveProject(hub, 'demo', { note: 'second', now: T0 });
  assert.equal(second.file, '2026/12/15/demo-2.zip');
  assert.notEqual(first.path, second.path);
  assert.equal(verifyArchiveFile(first.path).note, 'first');
  assert.equal(verifyArchiveFile(second.path).note, 'second');
});

test('archiveProject leaves active project intact if verification fails', (t) => {
  const { hub, projectDir } = setup(t);
  assert.throws(
    () =>
      archiveProject(hub, 'demo', {
        now: T0,
        verifyArchive: () => {
          throw new Error('simulated corruption');
        },
      }),
    /verification failed: simulated corruption.*left intact/i
  );
  assert.ok(fs.existsSync(path.join(projectDir, 'project.md')));
  assert.equal(listTasks(hub, 'demo').tasks.length, 2);
  assert.equal(fs.existsSync(path.join(hub, 'archive', '2026', '12', '15', 'demo.zip')), false);
});

test('restoreArchive restores files, validates manifest, and rejects active slug', (t) => {
  const { hub, work, projectDir } = setup(t);
  const archived = archiveProject(hub, 'demo', { note: 'done', now: T0 });

  restoreArchive(hub, 'demo');
  assert.equal(readProject(hub, 'demo').name, 'Demo Project');
  assert.equal(listTasks(hub, 'demo').tasks.length, 2);
  assert.ok(fs.existsSync(path.join(projectDir, 'prototypes', 'T-0001', 'login-v1', 'index.html')));
  assert.equal(fs.readFileSync(path.join(projectDir, 'prototypes', 'T-0001', 'login-v1', 'assets', 'style.css'), 'utf8'), 'body{color:red}');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(projectDir, 'canvas.json'), 'utf8')), CANVAS);
  assert.equal(fs.existsSync(path.join(projectDir, 'archive.json')), false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(hub, 'links.json'), 'utf8'))[work], 'demo');

  assert.throws(() => restoreArchive(hub, archived.path), /demo.*already exists/i);
  assert.throws(() => restoreArchive(hub, archived.path, { force: true }), /--force/);
  assert.throws(() => restoreArchive(hub, 'missing'), /No archive found/);
  assert.equal(fs.readdirSync(hub).filter((name) => name.startsWith('.restore-')).length, 0);

  archiveProject(hub, 'demo', { now: T0 });
  const fromPath = restoreArchive(hub, archived.path);
  assert.equal(fromPath.slug, 'demo');
});

test('listArchives returns manifests and warnings for corrupt zip', (t) => {
  const { hub } = setup(t);
  archiveProject(hub, 'demo', { note: 'listed', now: T0 });
  const badDir = path.join(hub, 'archive', '2026', '12', '16');
  fs.mkdirSync(badDir, { recursive: true });
  fs.writeFileSync(path.join(badDir, 'broken.zip'), 'not a zip');

  const { archives, warnings } = listArchives(hub);
  assert.equal(archives.length, 1);
  assert.equal(archives[0].file, '2026/12/15/demo.zip');
  assert.equal(archives[0].slug, 'demo');
  assert.equal(archives[0].note, 'listed');
  assert.deepEqual(archives[0].counts, { tasks: 2, done: 1, prototypes: 1 });
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].file, '2026/12/16/broken.zip');
});

test('archive validation rejects unsafe paths and missing files', (t) => {
  const { hub } = setup(t);
  archiveProject(hub, 'demo', { now: T0 });
  const goodManifest = {
    format: 1,
    slug: 'demo',
    name: 'Demo',
    archivedAt: T0.toISOString(),
    note: '',
    counts: { tasks: 0, done: 0, prototypes: 0 },
    files: ['project.md'],
  };
  assert.equal(validateManifest(goodManifest, 'm').files[0], 'project.md');
  assert.throws(() => validateManifest({ ...goodManifest, files: ['../evil'] }), /unsafe file path/);
  assert.throws(() => validateManifest({ ...goodManifest, files: ['tasks/x.json'] }), /missing project.md/);
  assert.throws(() => validateManifest({ ...goodManifest, format: 2 }), /unsupported format/);

  const zipPath = path.join(hub, 'evil.zip');
  fs.writeFileSync(
    zipPath,
    Buffer.from(
      zipSync({
        'archive.json': strToU8(JSON.stringify(goodManifest)),
      })
    )
  );
  assert.throws(() => restoreArchive(hub, zipPath), /missing file from manifest/);
});

test('CLI: archive, archive list, restore, and friendly errors', (t) => {
  const { hub, work } = setup(t);
  const cli = (args, cwd = work) => runCli(args, { cwd, hub });

  const archived = cli(['archive', '--note', 'Selesai']);
  assert.equal(archived.status, 0, archived.stderr);
  assert.match(archived.stdout, /Archived "demo" -> \d{4}\/\d{2}\/\d{2}\/demo\.zip/);
  assert.match(archived.stdout, /Tasks: 2 \(1 done\), prototypes: 1/);
  assert.equal(fs.existsSync(path.join(hub, 'projects', 'demo')), false);

  const listed = cli(['archive', 'list']);
  assert.equal(listed.status, 0, listed.stderr);
  assert.match(listed.stdout, /demo\.zip\s+demo\s+Demo Project\s+.*2 tasks \(1 done\)\s+1 prototypes\s+"Selesai"/);

  const restore = cli(['restore', 'demo']);
  assert.equal(restore.status, 0, restore.stderr);
  assert.match(restore.stdout, /Restored "demo" ->/);
  assert.ok(fs.existsSync(path.join(hub, 'projects', 'demo', 'project.md')));

  const again = cli(['restore', 'demo']);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /already exists/);
  assert.match(cli(['restore']).stderr, /Usage: taskvas restore/);
  assert.match(cli(['archive', 'a', 'b']).stderr, /Too many arguments/);
  assert.match(cli(['archive', 'list', 'x']).stderr, /does not take arguments/);
  assert.match(cli(['restore', 'nope']).stderr, /No archive found/);
});
