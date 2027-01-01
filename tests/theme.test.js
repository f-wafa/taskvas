import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  THEMES,
  applyTheme,
  nextTheme,
  normalizeTheme,
  resolveTheme,
} from '../web/theme.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('theme helpers normalize, resolve, toggle, and apply the theme', () => {
  assert.equal(THEME_STORAGE_KEY, 'taskvas.theme');
  assert.deepEqual(THEMES, ['dark', 'light']);
  assert.equal(THEME_COLORS.dark, '#0a0a0b');
  assert.equal(THEME_COLORS.light, '#f2eee5');

  assert.equal(normalizeTheme('light'), 'light');
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('sepia'), null);
  assert.equal(normalizeTheme(undefined), null);

  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('dark', true), 'dark');
  assert.equal(resolveTheme(null, true), 'light');
  assert.equal(resolveTheme(null, false), 'dark');
  assert.equal(resolveTheme('bogus', true), 'light');

  assert.equal(nextTheme('dark'), 'light');
  assert.equal(nextTheme('light'), 'dark');
  assert.equal(nextTheme('bogus'), 'light');

  const root = { dataset: {} };
  const meta = {
    attrs: {},
    setAttribute(name, value) {
      this.attrs[name] = value;
    },
  };
  assert.equal(applyTheme('light', { root, meta }), 'light');
  assert.equal(root.dataset.theme, 'light');
  assert.equal(meta.attrs.content, THEME_COLORS.light);
  assert.equal(applyTheme('dark', { root, meta }), 'dark');
  assert.equal(root.dataset.theme, 'dark');
  assert.equal(meta.attrs.content, THEME_COLORS.dark);
  assert.equal(applyTheme('bogus', { root, meta }), 'dark');
  assert.equal(root.dataset.theme, 'dark');
});

test('theme init script applies the stored or system preference before paint', () => {
  const init = fs.readFileSync(path.join(ROOT, 'web', 'theme-init.js'), 'utf8');
  assert.match(init, /localStorage\.getItem\('taskvas\.theme'\)/);
  assert.match(init, /stored === 'light' \|\| stored === 'dark'/);
  assert.match(init, /prefers-color-scheme: light/);
  assert.match(init, /document\.documentElement\.dataset\.theme = theme/);
  assert.match(init, /theme === 'light' \? '#f2eee5' : '#0a0a0b'/);
  assert.doesNotMatch(init, /document\.write|innerHTML/);
});

test('index.html loads theme init before the stylesheet and exposes an accessible toggle', () => {
  const html = fs.readFileSync(path.join(ROOT, 'web', 'index.html'), 'utf8');
  const initIndex = html.indexOf('<script src="/theme-init.js"></script>');
  const cssIndex = html.indexOf('<link rel="stylesheet" href="/styles.css" />');
  assert.ok(initIndex > 0 && cssIndex > initIndex, 'theme init must run before the stylesheet');
  assert.match(html, /<meta name="color-scheme" content="dark light" \/>/);
  assert.match(html, /<meta name="theme-color" content="#0a0a0b" \/>/);
  assert.match(
    html,
    /<button\s+type="button"\s+class="theme-toggle"\s+id="theme-toggle"[\s\S]*?aria-label="Toggle light and dark theme"[\s\S]*?<\/button>/
  );
  assert.match(html, /<span class="theme-toggle-label" id="theme-toggle-label" aria-hidden="true"><\/span>/);
});

test('styles.css defines light overrides while keeping dark as the default', () => {
  const css = fs.readFileSync(path.join(ROOT, 'web', 'styles.css'), 'utf8');
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/);
  assert.ok(rootBlock, 'missing :root token block');
  assert.match(rootBlock[1], /color-scheme:\s*dark/);
  assert.match(rootBlock[1], /--safelight:\s*#f0a03c/);

  const lightBlock = css.match(/:root\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);
  assert.ok(lightBlock, 'missing light theme token block');
  assert.match(lightBlock[1], /color-scheme:\s*light/);
  for (const token of ['--room', '--base', '--base-2', '--line', '--line-strong', '--bone', '--dim', '--faint', '--safelight', '--blocked', '--done']) {
    assert.match(lightBlock[1], new RegExp(`${token}:`), `light theme is missing ${token}`);
  }
  assert.match(lightBlock[1], /--room:\s*#f2eee5/);
  assert.match(lightBlock[1], /--safelight:\s*#96520a/);

  assert.match(css, /\.theme-toggle\s*\{/);
  assert.match(css, /\.theme-toggle-label::after\s*\{[^}]*content:\s*"Light"/);
  assert.match(css, /:root\[data-theme="light"\]\s+\.theme-icon-sun\s*\{[^}]*display:\s*none/);
  assert.match(css, /:root\[data-theme="light"\]\s+\.theme-icon-moon\s*\{[^}]*display:\s*block/);
  assert.match(css, /:root\[data-theme="light"\]\s+\.theme-toggle-label::after\s*\{[^}]*content:\s*"Dark"/);
});
