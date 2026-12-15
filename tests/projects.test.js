import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  linkProject,
  listProjects,
  parseProjectFile,
  readProject,
  resolveCurrentProject,
} from '../src/projects.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

test('linkProject creates the hub project structure and links the folder', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);

  const result = linkProject(hub, {
    slug: 'toko-online',
    dir: work,
    name: 'Toko Online',
    description: 'Toko online kecil.',
    now: new Date('2026-12-15T10:00:00.000Z'),
  });

  assert.equal(result.created, true);
  const projectPath = path.join(hub, 'projects', 'toko-online');
  assert.ok(fs.existsSync(path.join(projectPath, 'tasks')));
  assert.ok(fs.existsSync(path.join(projectPath, 'prototypes')));

  const project = readProject(hub, 'toko-online');
  assert.equal(project.name, 'Toko Online');
  assert.equal(project.body, 'Toko online kecil.');
  assert.equal(project.meta.created, '2026-12-15T10:00:00.000Z');

  assert.deepEqual(listProjects(hub), [
    {
      slug: 'toko-online',
      name: 'Toko Online',
      description: 'Toko online kecil.',
      createdAt: '2026-12-15T10:00:00.000Z',
    },
  ]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(hub, 'links.json'), 'utf8')), {
    [work]: 'toko-online',
  });

  const nested = path.join(work, 'src', 'pages');
  fs.mkdirSync(nested, { recursive: true });
  assert.equal(resolveCurrentProject(hub, nested).slug, 'toko-online');
});

test('linking an existing project from another folder keeps its project.md', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const first = path.join(root, 'first');
  const second = path.join(root, 'second');
  fs.mkdirSync(first);
  fs.mkdirSync(second);

  const created = linkProject(hub, { slug: 'demo', dir: first, name: 'Demo' });
  const linkedAgain = linkProject(hub, { slug: 'demo', dir: second, name: 'Renamed' });

  assert.equal(created.created, true);
  assert.equal(linkedAgain.created, false);
  assert.equal(readProject(hub, 'demo').name, 'Demo');
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(hub, 'links.json'), 'utf8'))).length, 2);
});

test('linkProject rejects invalid slugs and missing directories', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  assert.throws(() => linkProject(path.join(root, 'hub'), { slug: 'Bad Slug', dir: root }), /Invalid slug/);
  assert.throws(() => linkProject(path.join(root, 'hub'), { slug: 'demo' }), /target directory/);
});

test('parseProjectFile handles frontmatter, plain markdown, and CRLF', () => {
  const parsed = parseProjectFile('---\r\nname: Demo\r\nslug: demo\r\n---\r\n\r\n# Demo\r\n\r\nBody text\r\n');
  assert.equal(parsed.meta.name, 'Demo');
  assert.equal(parsed.meta.slug, 'demo');
  assert.equal(parsed.body, '# Demo\n\nBody text');
  assert.deepEqual(parseProjectFile('just text'), { meta: {}, body: 'just text' });
});

test('CLI: project link, where (also from a subfolder), and project list', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  const nested = path.join(work, 'src', 'app');
  fs.mkdirSync(nested, { recursive: true });

  const link = runCli(['project', 'link', 'demo-app', '--name', 'Demo App', '--desc', 'A demo'], {
    cwd: work,
    hub,
  });
  assert.equal(link.status, 0, link.stderr);
  assert.match(link.stdout, /Created project "demo-app"/);
  assert.match(readProject(hub, 'demo-app').body, /A demo/);

  const where = runCli(['where'], { cwd: nested, hub });
  assert.equal(where.status, 0, where.stderr);
  assert.equal(where.stdout.trim(), path.join(hub, 'projects', 'demo-app'));

  const list = runCli(['project', 'list'], { cwd: work, hub });
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /demo-app\s+Demo App/);
});

test('CLI: errors are friendly and --hub overrides TASKVAS_HOME', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const envHub = path.join(root, 'env-hub');
  const flagHub = path.join(root, 'flag-hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);

  const unlinked = runCli(['where'], { cwd: work, hub: envHub });
  assert.equal(unlinked.status, 1);
  assert.match(unlinked.stderr, /No project is linked/);

  const viaFlag = runCli(['--hub', flagHub, 'project', 'link', 'flagged'], { cwd: work, hub: envHub });
  assert.equal(viaFlag.status, 0, viaFlag.stderr);
  assert.ok(fs.existsSync(path.join(flagHub, 'projects', 'flagged', 'project.md')));
  assert.equal(fs.existsSync(path.join(envHub, 'projects', 'flagged')), false);

  assert.equal(runCli(['nope'], { cwd: work, hub: envHub }).status, 1);
  assert.equal(runCli(['project', 'link'], { cwd: work, hub: envHub }).status, 1);
  assert.equal(runCli(['project', 'link', 'demo', '--bogus', 'x'], { cwd: work, hub: envHub }).status, 1);
  assert.equal(runCli(['help'], { cwd: work, hub: envHub }).status, 0);
});
