import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildReleaseNotes,
  extractChangelogSection,
  parseRepository,
} from '../scripts/github-release.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('npm publish is hooked to the GitHub release script', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.postpublish, 'node scripts/github-release.js');
  assert.equal(pkg.scripts['release:github'], 'node scripts/github-release.js');
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts', 'github-release.js')));
});

test('repository URLs normalize to a GitHub slug and web URL', () => {
  assert.deepEqual(parseRepository({ repository: { url: 'git+https://github.com/f-wafa/taskvas.git' } }), {
    host: 'github.com',
    slug: 'f-wafa/taskvas',
    url: 'https://github.com/f-wafa/taskvas',
  });
  assert.deepEqual(parseRepository({ repository: 'git@github.com:f-wafa/taskvas.git' }), {
    host: 'github.com',
    slug: 'f-wafa/taskvas',
    url: 'https://github.com/f-wafa/taskvas',
  });
  assert.throws(() => parseRepository({}), /missing repository/);
});

test('changelog extraction isolates the matching version section', () => {
  const changelog = [
    '# Changelog',
    '## [0.3.0] - 2026-12-20',
    '### Added',
    '- Thing',
    '## [0.2.1] - 2026-12-19',
    '### Fixed',
    '- Bug',
    '[0.3.0]: https://example.test/v0.3.0',
    '',
  ].join('\n');
  assert.equal(extractChangelogSection(changelog, '0.3.0'), '### Added\n- Thing');
  assert.equal(extractChangelogSection(changelog, '0.2.1'), '### Fixed\n- Bug');
  assert.equal(extractChangelogSection(changelog, '9.9.9'), null);
});

test('release notes follow the existing Taskvas release format', () => {
  const notes = buildReleaseNotes({
    pkg: { name: 'taskvas', bin: { taskvas: 'bin/taskvas.js' } },
    version: '0.3.0',
    section: '### Added\n- Thing',
    repo: { url: 'https://github.com/f-wafa/taskvas' },
    previousTag: 'v0.2.1',
  });
  assert.equal(
    notes,
    [
      '# Taskvas v0.3.0',
      '',
      '## Added',
      '',
      '- Thing',
      '',
      '## Install',
      '',
      '```sh',
      'npm install -g taskvas',
      'taskvas help',
      '```',
      '',
      'Full changelog: [CHANGELOG.md](https://github.com/f-wafa/taskvas/blob/v0.3.0/CHANGELOG.md)',
      '',
      '**Full Changelog**: https://github.com/f-wafa/taskvas/compare/v0.2.1...v0.3.0',
      '',
    ].join('\n')
  );
});

test('release notes omit the compare link for the first release', () => {
  const notes = buildReleaseNotes({
    pkg: { name: 'taskvas', bin: { taskvas: 'bin/taskvas.js' } },
    version: '0.1.0',
    section: 'First public release.\n### Added\n- Local hub',
    repo: { url: 'https://github.com/f-wafa/taskvas' },
    previousTag: null,
  });
  assert.match(notes, /First public release\.\n\n## Added\n\n- Local hub/);
  assert.doesNotMatch(notes, /compare\//);
});
