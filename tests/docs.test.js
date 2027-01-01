import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('README covers features, installation, quickstart, skill, hub architecture, and commands', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  for (const heading of [
    '## Features',
    '## Requirements',
    '## Installation',
    '## Quickstart',
    '## Web UI',
    '## Skill (`@taskvas`)',
    '## Hub architecture',
    '## Demo hub',
    '## Commands',
    '## Development',
    '## License',
  ]) {
    assert.ok(readme.includes(heading), `README is missing ${heading}`);
  }
  for (const command of [
    'taskvas project link',
    'taskvas task add',
    'taskvas start',
    'taskvas stop',
    'taskvas archive',
    'taskvas archive list',
    'taskvas restore',
    'taskvas doctor',
    'taskvas skill install',
    'taskvas skill status',
    'taskvas help',
  ]) {
    assert.ok(readme.includes(command), `README does not mention ${command}`);
  }
  assert.match(readme, /npm install -g taskvas/);
  assert.match(readme, /npx taskvas help/);
  assert.match(readme, /\$TASKVAS_HOME/);
  assert.match(readme, /--hub <dir>/);
  assert.match(readme, /Reset position/);
  assert.match(readme, /Reset layout/);
  assert.match(readme, /Before archive and restore operations/);
  assert.doesNotMatch(readme, /After archive and restore operations/);
  assert.match(readme, /\[MIT\]\(\.\/LICENSE\)/);
  assert.match(readme, /assets\/social-preview\.png/);
  for (const asset of [
    'assets/demo.gif',
    'assets/screenshots/board.png',
    'assets/screenshots/canvas.png',
    'assets/screenshots/board-light.png',
    'assets/screenshots/canvas-light.png',
    'assets/screenshots/new-task-dialog.png',
    'assets/screenshots/archive.png',
  ]) {
    assert.ok(readme.includes(asset), `README does not reference ${asset}`);
    assert.ok(fs.existsSync(path.join(ROOT, asset)), `missing ${asset}`);
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'social-preview.svg')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'social-preview.png')));

  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  assert.match(changelog, /## \[0\.4\.1\] - 2027-01-01/);
  assert.match(changelog, /Refreshed README screenshots/);
  assert.match(changelog, /## \[0\.4\.0\] - 2027-01-01/);
  assert.match(changelog, /Light and dark themes/);
  assert.match(changelog, /## \[0\.3\.0\] - 2026-12-25/);
  assert.match(changelog, /Canvas comments/);
  assert.match(changelog, /## \[0\.2\.0\] - 2026-12-18/);
  assert.match(changelog, /AI skill installer/);
  assert.match(changelog, /## \[0\.1\.0\] - 2026-12-17/);
  assert.match(changelog, /First public release/);
});

test('LICENSE is MIT and package metadata points at the GitHub repository', () => {
  const license = fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8');
  assert.match(license, /^MIT License\n/);
  assert.match(license, /Copyright \(c\) 2026 f-wafa/);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'taskvas');
  assert.equal(pkg.version, '0.4.1');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.author, 'f-wafa');
  assert.deepEqual(pkg.repository, { type: 'git', url: 'git+https://github.com/f-wafa/taskvas.git' });
  assert.equal(pkg.homepage, 'https://github.com/f-wafa/taskvas#readme');
  assert.deepEqual(pkg.bugs, { url: 'https://github.com/f-wafa/taskvas/issues' });
  assert.ok(pkg.files.includes('LICENSE'));
  assert.ok(pkg.files.includes('CHANGELOG.md'));
  assert.ok(pkg.files.includes('assets'));
  assert.ok(pkg.files.includes('web'));
  assert.ok(pkg.files.includes('src'));
  assert.ok(pkg.files.includes('bin'));
  assert.ok(pkg.files.includes('examples'));
  assert.ok(pkg.files.includes('DESIGN.md'));
  assert.ok(pkg.files.includes('PRODUCT.md'));
});

test('gitignore keeps local working notes, hub data, and dependencies out of git', () => {
  const ignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const entry of ['prd.md', 'format.md', 'node_modules/', '.taskvas/', '.impeccable/']) {
    assert.ok(
      ignore.split(/\r?\n/).includes(entry),
      `.gitignore is missing ${entry}`
    );
  }
});
