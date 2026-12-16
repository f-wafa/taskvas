import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  findLinkedProject,
  isInside,
  removePath,
  resolveHubDir,
  slugify,
  validateSlug,
} from '../src/hub.js';
import { makeTempDir, removeDir } from './helpers.js';

test('slugify turns a project name into a safe slug', () => {
  assert.equal(slugify('Toko Online'), 'toko-online');
  assert.equal(slugify('  Café & Résumé!! '), 'cafe-resume');
  assert.equal(slugify('a'.repeat(80)), 'a'.repeat(63));
  assert.throws(() => slugify('!!!'), /Cannot derive a slug/);
});

test('validateSlug accepts lowercase slugs and rejects everything else', () => {
  assert.equal(validateSlug('toko-online-2'), 'toko-online-2');
  for (const bad of ['Toko', 'toko_online', '-toko', 'toko-', 'a'.repeat(64), '', null]) {
    assert.throws(() => validateSlug(bad), /Invalid slug/);
  }
});

test('resolveHubDir prefers the explicit hub over the environment and home', () => {
  const env = { TASKVAS_HOME: path.join('C:', 'env-hub') };
  assert.equal(resolveHubDir({ hub: './flag-hub' }), path.resolve('./flag-hub'));
  assert.equal(resolveHubDir({ env }), path.join('C:', 'env-hub'));
  assert.ok(resolveHubDir({ env: {} }).endsWith('.taskvas'));
});

test('findLinkedProject picks the most specific linked folder', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const app = path.join(root, 'app');
  const nested = path.join(app, 'src', 'pages');
  const sibling = path.join(root, 'other');
  const links = { [root]: 'root-proj', [app]: 'app-proj' };

  assert.equal(findLinkedProject(links, nested), 'app-proj');
  assert.equal(findLinkedProject(links, app), 'app-proj');
  assert.equal(findLinkedProject(links, sibling), 'root-proj');
  assert.equal(findLinkedProject(links, path.dirname(root)), null);
  assert.equal(findLinkedProject({}, root), null);
  assert.equal(isInside(app, nested), true);
  assert.equal(isInside(app, path.join(root, 'application')), false);
});

test('linked folder matching ignores case on Windows', { skip: process.platform !== 'win32' }, (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const app = path.join(root, 'App');
  const links = { [app]: 'app-proj' };
  assert.equal(findLinkedProject(links, path.join(root, 'app', 'src')), 'app-proj');
});

test('removePath removes nested trees and ignores missing paths', (t) => {
  const root = makeTempDir();
  t.after(() => removeDir(root));
  const tree = path.join(root, 'tree');
  fs.mkdirSync(path.join(tree, 'nested'), { recursive: true });
  fs.writeFileSync(path.join(tree, 'nested', 'file.txt'), 'content');
  const single = path.join(root, 'single.txt');
  fs.writeFileSync(single, 'content');

  removePath(tree, { recursive: true });
  assert.equal(fs.existsSync(tree), false);
  removePath(single);
  assert.equal(fs.existsSync(single), false);
  removePath(tree, { recursive: true });
  removePath(single);
});
