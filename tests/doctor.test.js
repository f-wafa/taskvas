import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { archiveProject, restoreArchive } from '../src/archive.js';
import { doctorHub } from '../src/doctor.js';
import { writeLinks } from '../src/hub.js';
import { linkProject } from '../src/projects.js';
import { snapshotHub } from '../src/snapshot.js';
import { addTask } from '../src/tasks.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

const T0 = new Date(2026, 11, 15, 10, 0, 0);

function setup(t) {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const hub = path.join(root, 'hub');
  const work = path.join(root, 'work');
  fs.mkdirSync(work);
  linkProject(hub, { slug: 'demo', dir: work, name: 'Demo Project' });
  addTask(hub, 'demo', { title: 'Login' }, { now: T0 });
  return { root, hub, work, projectDir: path.join(hub, 'projects', 'demo') };
}

function gitAvailable() {
  const probe = spawnSync('git', ['--version'], { encoding: 'utf8', windowsHide: true });
  return !probe.error && probe.status === 0;
}

test('snapshotHub initializes git, commits all hub changes, and skips empty commits', (t) => {
  if (!gitAvailable()) {
    t.skip('git is not available');
    return;
  }
  const { hub } = setup(t);
  const first = snapshotHub(hub, 'pre-archive demo', { now: T0 });
  assert.equal(first.ok, true, first.error);
  assert.match(first.message, /^snapshot: pre-archive demo /);
  assert.ok(first.commit);
  assert.ok(fs.existsSync(path.join(hub, '.git')));

  const log = spawnSync('git', ['log', '-1', '--format=%s'], { cwd: hub, encoding: 'utf8', windowsHide: true });
  assert.equal(log.status, 0, log.stderr);
  assert.equal(log.stdout.trim(), `snapshot: pre-archive demo (${T0.toISOString()})`);

  const second = snapshotHub(hub, 'no changes', { now: T0 });
  assert.equal(second.ok, true);
  assert.equal(second.commit, null);

  addTask(hub, 'demo', { title: 'Second' }, { now: T0 });
  const third = snapshotHub(hub, 'after task', { now: T0 });
  assert.equal(third.ok, true, third.error);
  assert.ok(third.commit);
  assert.notEqual(third.commit, first.commit);
  const count = spawnSync('git', ['rev-list', '--count', 'HEAD'], { cwd: hub, encoding: 'utf8', windowsHide: true });
  assert.equal(count.stdout.trim(), '2');
});

test('snapshotHub is best-effort and returns an error when git fails', (t) => {
  const { hub } = setup(t);
  const result = snapshotHub(hub, 'pre-archive demo', { git: 'taskvas-no-such-git-binary' });
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test('archive and restore take a snapshot before mutating and record failures', (t) => {
  const { hub, projectDir } = setup(t);
  const calls = [];
  const archived = archiveProject(hub, 'demo', {
    now: T0,
    snapshot: (hubDir, label) => {
      calls.push({ hubDir, label, projectExisted: fs.existsSync(path.join(projectDir, 'project.md')) });
      return { ok: false, error: 'simulated snapshot failure' };
    },
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].label, 'pre-archive demo');
  assert.equal(calls[0].projectExisted, true);
  assert.equal(archived.snapshot.ok, false);
  assert.equal(fs.existsSync(archived.path), true);
  assert.equal(fs.existsSync(projectDir), false);

  const restored = restoreArchive(hub, archived.path, {
    now: T0,
    snapshot: (hubDir, label) => {
      calls.push({ hubDir, label, projectExisted: fs.existsSync(path.join(projectDir, 'project.md')) });
      return { ok: true, commit: 'abc123', message: 'snapshot' };
    },
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].label, 'pre-restore demo');
  assert.equal(calls[1].projectExisted, false);
  assert.equal(restored.snapshot.commit, 'abc123');
  assert.ok(fs.existsSync(path.join(projectDir, 'project.md')));
});

test('doctorHub reports a healthy hub and all required problem types', (t) => {
  const { hub, projectDir } = setup(t);
  assert.deepEqual(doctorHub(hub), { hubDir: hub, ok: true, issues: [] });

  // Valid prototype (must not be reported).
  const validProto = path.join(projectDir, 'prototypes', 'T-0001', 'login-v1');
  fs.mkdirSync(validProto, { recursive: true });
  fs.writeFileSync(path.join(validProto, 'index.html'), '<!doctype html>');
  assert.equal(doctorHub(hub).ok, true);

  // Broken link to a missing project.
  const linksPath = path.join(hub, 'links.json');
  const links = JSON.parse(fs.readFileSync(linksPath, 'utf8'));
  links['C:/somewhere/ghost'] = 'ghost';
  writeLinks(hub, links);

  // Invalid task JSON.
  fs.writeFileSync(path.join(projectDir, 'tasks', 'T-0002.json'), '{ broken');

  // Prototype without index.html.
  fs.mkdirSync(path.join(projectDir, 'prototypes', 'T-0001', 'no-index'), { recursive: true });

  // Orphan prototype folder (task T-9999 does not exist).
  const orphan = path.join(projectDir, 'prototypes', 'T-9999', 'old');
  fs.mkdirSync(orphan, { recursive: true });
  fs.writeFileSync(path.join(orphan, 'index.html'), '<!doctype html>');

  // Orphan entry with an invalid task id.
  fs.mkdirSync(path.join(projectDir, 'prototypes', 'stray'), { recursive: true });

  // Corrupt zip and zip without manifest.
  const archiveDir = path.join(hub, 'archive', '2026', '12', '15');
  fs.mkdirSync(archiveDir, { recursive: true });
  fs.writeFileSync(path.join(archiveDir, 'corrupt.zip'), 'not a zip');
  fs.writeFileSync(
    path.join(archiveDir, 'no-manifest.zip'),
    Buffer.from(zipSync({ 'project.md': strToU8('x') }))
  );

  const report = doctorHub(hub);
  assert.equal(report.ok, false);
  const codes = report.issues.map((issue) => issue.code);
  assert.equal(codes.filter((code) => code === 'broken-link').length, 1);
  assert.equal(codes.filter((code) => code === 'invalid-task').length, 1);
  assert.equal(codes.filter((code) => code === 'prototype-missing-index').length, 1);
  assert.equal(codes.filter((code) => code === 'orphan-prototype').length, 2);
  assert.equal(codes.filter((code) => code === 'archive-corrupt').length, 1);
  assert.equal(codes.filter((code) => code === 'archive-missing-manifest').length, 1);
  assert.ok(report.issues.some((issue) => issue.message.includes('ghost')));
  assert.ok(report.issues.some((issue) => issue.message.includes('T-0002.json')));
  assert.ok(report.issues.some((issue) => issue.message.includes('no-index')));
  assert.ok(report.issues.some((issue) => issue.message.includes('T-9999')));
  assert.ok(report.issues.some((issue) => issue.message.includes('stray')));
  assert.ok(!report.issues.some((issue) => issue.message.includes('login-v1')));
});

test('CLI: doctor prints healthy and issue reports; archive prints snapshot failure warning', (t) => {
  const { hub, work } = setup(t);
  const cli = (args, env = {}) => runCli(args, { cwd: work, hub, env });

  const healthy = cli(['doctor']);
  assert.equal(healthy.status, 0, healthy.stderr);
  assert.match(healthy.stdout, /No issues found\./);

  fs.writeFileSync(path.join(hub, 'projects', 'demo', 'tasks', 'T-0002.json'), '{ broken');
  const broken = cli(['doctor']);
  assert.equal(broken.status, 0, broken.stderr);
  assert.match(broken.stdout, /Found 1 issue\(s\):/);
  assert.match(broken.stdout, /\[invalid-task\].*T-0002\.json/);
  const strictBroken = cli(['doctor', '--strict']);
  assert.equal(strictBroken.status, 1, strictBroken.stderr);
  assert.match(strictBroken.stdout, /Found 1 issue\(s\):/);
  assert.match(cli(['doctor', 'extra']).stderr, /"doctor" does not take arguments/);

  const archived = archiveProject(hub, 'demo', {
    now: T0,
    snapshot: () => ({ ok: false, error: 'simulated' }),
  });
  assert.equal(archived.snapshot.ok, false);
  restoreArchive(hub, archived.path, { now: T0, snapshot: () => ({ ok: true, commit: null }) });

  const noGitArchive = cli(['archive', 'demo', '--note', 'x'], { PATH: '' });
  assert.equal(noGitArchive.status, 0, noGitArchive.stderr);
  assert.match(noGitArchive.stdout, /Archived "demo"/);
  assert.match(noGitArchive.stderr, /Warning: hub snapshot failed:/);

  const noGitRestore = cli(['restore', 'demo'], { PATH: '' });
  assert.equal(noGitRestore.status, 0, noGitRestore.stderr);
  assert.match(noGitRestore.stdout, /Restored "demo"/);
  assert.match(noGitRestore.stderr, /Warning: hub snapshot failed:/);
});
