import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { doctorHub } from '../src/doctor.js';
import { listProjects } from '../src/projects.js';
import { listPrototypes } from '../src/prototypes.js';
import { startServer } from '../src/server.js';
import { listTasks } from '../src/tasks.js';
import { runCli } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEMO_HUB = path.join(ROOT, 'examples', 'demo');

test('SKILL.md frontmatter and workflow satisfy the manual-only skill contract', () => {
  const skill = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(skill);
  assert.ok(frontmatter, 'SKILL.md must start with YAML frontmatter');
  assert.match(frontmatter[1], /^name:\s*taskvas\s*$/m);
  const description = /^description:\s*(.+)$/m.exec(frontmatter[1]);
  assert.ok(description, 'description is required');
  assert.match(description[1], /@taskvas/);
  assert.match(description[1], /only/i);
  assert.match(description[1], /never auto-invoke/i);

  for (const check of [
    /taskvas where/,
    /taskvas project link <slug> \./,
    /taskvas task add/,
    /taskvas task list/,
    /taskvas task update/,
    /taskvas start/,
    /taskvas stop/,
    /taskvas archive/,
    /taskvas restore/,
    /taskvas doctor/,
    /TASKVAS_HOME/,
    /~\/\.taskvas/,
    /tasks\/\*\.json/,
    /links\.json/,
    /canvas\.json/,
    /prototypes\/<taskId>\/<prototype>\/index\.html/,
    /mobile\.html/,
    /<= 480px/,
    /no CDN/i,
    /external network requests/i,
    /archive\/YYYY\/MM\/DD\/<slug>\.zip/,
    /explicit(?:ly)? .*confirm/i,
  ]) {
    assert.match(skill, check, `SKILL.md should document ${check}`);
  }
  assert.match(skill, /Never auto-invoke this skill without an explicit `@taskvas`/i);
  assert.doesNotMatch(skill, /taskvas restore[^\n]*--force/);
  assert.match(skill, /Never create Taskvas data files in the user's project repository/i);
  assert.match(skill, /Never hand-edit `tasks\/\*\.json`, `links\.json`, or `canvas\.json`/i);
});

test('README documents the @taskvas skill and how to run the demo hub', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.match(readme, /^# Taskvas/m);
  assert.match(readme, /## Skill \(`@taskvas`\)/);
  assert.match(readme, /manual-only/i);
  assert.match(readme, /@taskvas/);
  assert.match(readme, /never auto-invokes/i);
  assert.match(readme, /SKILL\.md/);
  assert.match(readme, /TASKVAS_HOME/);
  assert.match(readme, /examples\/demo/);
  assert.match(readme, /project link/);
  assert.match(readme, /taskvas archive/);
});

test('demo hub is valid, portable, and lists four tasks with two complete prototypes', () => {
  const report = doctorHub(DEMO_HUB);
  assert.equal(report.ok, true, JSON.stringify(report.issues));
  assert.deepEqual(report.issues, []);
  assert.equal(fs.existsSync(path.join(DEMO_HUB, 'links.json')), false);
  assert.equal(fs.existsSync(path.join(DEMO_HUB, 'server.json')), false);

  const projects = listProjects(DEMO_HUB);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].slug, 'demo');
  assert.equal(projects[0].name, 'Mira Ceramics');
  assert.match(projects[0].description, /Demo project for Taskvas/);

  const { tasks, warnings } = listTasks(DEMO_HUB, 'demo');
  assert.deepEqual(warnings, []);
  assert.equal(tasks.length, 4);
  assert.deepEqual(
    tasks.map((task) => task.id),
    ['T-0001', 'T-0002', 'T-0003', 'T-0004']
  );
  assert.deepEqual(
    [...new Set(tasks.map((task) => task.status))].sort(),
    ['blocked', 'doing', 'done', 'todo']
  );
  for (const task of tasks) {
    assert.ok(task.title.length > 0);
    assert.ok(task.description.length > 0);
    assert.ok(task.tags.length > 0);
  }

  const protoReport = listPrototypes(DEMO_HUB, 'demo');
  assert.deepEqual(protoReport.warnings, []);
  assert.deepEqual(
    protoReport.prototypes.map((prototype) => prototype.id),
    ['T-0001/home-v1', 'T-0002/booking-v1']
  );
  for (const prototype of protoReport.prototypes) {
    assert.equal(prototype.hasMobile, true);
    assert.equal(prototype.mobileSource, 'mobile.html');
  }
});

test('demo prototypes are responsive, self-contained, and make no external requests', () => {
  const { prototypes } = listPrototypes(DEMO_HUB, 'demo');
  for (const prototype of prototypes) {
    const dir = path.join(DEMO_HUB, 'projects', 'demo', 'prototypes', prototype.taskId, prototype.slug);
    const files = ['index.html', 'mobile.html'];
    for (const name of files) {
      const file = path.join(dir, name);
      assert.ok(fs.existsSync(file), `${prototype.id}/${name} should exist`);
      const html = fs.readFileSync(file, 'utf8');
      assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1"/);
      assert.match(html, /@media \(max-width: 480px\)/);
      assert.match(html, /<style>/);
      assert.match(html, /<script>/);
      assert.match(html, /Demo prototype for Taskvas/);
      assert.doesNotMatch(html, /https?:\/\//i, `${prototype.id}/${name} must not reference external URLs`);
      assert.doesNotMatch(html, /@import/i);
      assert.doesNotMatch(html, /<link\b/i);
      assert.doesNotMatch(html, /<script[^>]+\bsrc=/i);
      assert.doesNotMatch(html, /url\(\s*['"]?\/\//i);
    }
    const desktop = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const mobile = fs.readFileSync(path.join(dir, 'mobile.html'), 'utf8');
    assert.notEqual(desktop, mobile, `${prototype.id} mobile layout should be distinct`);
    assert.match(desktop, /role="alert"/);
    assert.match(mobile, /role="alert"/);
    assert.match(desktop, /<form\b/);
    assert.match(mobile, /<form\b/);
    if (prototype.slug === 'booking-v1') {
      assert.match(desktop, /aria-pressed/);
      assert.match(mobile, /aria-pressed/);
    }
  }
});

test('demo hub appears on Board and Canvas through the server and CLI', async (t) => {
  const instance = await startServer({ hubDir: DEMO_HUB, port: 0 });
  t.after(() => instance.close());

  const projects = await (await fetch(`${instance.url}/api/projects`)).json();
  assert.deepEqual(
    projects.map((project) => project.slug),
    ['demo']
  );

  const response = await fetch(`${instance.url}/api/projects/demo`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.project.name, 'Mira Ceramics');
  assert.equal(payload.tasks.length, 4);
  assert.equal(payload.prototypes.length, 2);
  assert.deepEqual(payload.warnings, []);
  for (const prototype of payload.prototypes) {
    assert.equal(prototype.mobileSource, 'mobile.html');
    for (const file of ['index.html', 'mobile.html']) {
      const asset = await fetch(`${instance.url}/p/demo/prototypes/${prototype.dir}/${file}`);
      assert.equal(asset.status, 200);
      assert.match(asset.headers.get('content-type') || '', /text\/html/);
      const body = await asset.text();
      assert.match(body, /Mira Ceramics/);
    }
  }

  const doctor = runCli(['doctor'], { cwd: ROOT, hub: DEMO_HUB });
  assert.equal(doctor.status, 0, doctor.stderr);
  assert.match(doctor.stdout, /No issues found\./);
  const list = runCli(['project', 'list'], { cwd: ROOT, hub: DEMO_HUB });
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /demo\s+Mira Ceramics/);
});
