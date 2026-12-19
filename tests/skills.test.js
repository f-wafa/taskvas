import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  SKILL_TARGETS,
  chooseAgents,
  formatAgentMenu,
  installSkill,
  isGlobalInstall,
  parseAgentList,
  parseAgentSelection,
  skillInstallPath,
  skillSourcePath,
  skillStatus,
} from '../src/skills.js';
import { makeTempDir, removeDir, runCli } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = path.join(ROOT, 'bin', 'taskvas.js');
const SKILL = fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8');

test('skill targets cover Codex, Claude Code, Antigravity, Hermes, and OpenCode', () => {
  assert.deepEqual(
    SKILL_TARGETS.map((target) => target.id),
    ['codex', 'claude', 'antigravity', 'hermes', 'opencode']
  );
  assert.deepEqual(
    SKILL_TARGETS.map((target) => target.label),
    ['Codex', 'Claude Code', 'Antigravity', 'Hermes', 'OpenCode']
  );
  const home = path.join(os.tmpdir(), 'fake-home');
  assert.equal(skillInstallPath(SKILL_TARGETS[0], { home }), path.join(home, '.codex', 'skills', 'taskvas', 'SKILL.md'));
  assert.equal(skillInstallPath(SKILL_TARGETS[1], { home }), path.join(home, '.claude', 'skills', 'taskvas', 'SKILL.md'));
  assert.equal(
    skillInstallPath(SKILL_TARGETS[2], { home }),
    path.join(home, '.gemini', 'config', 'skills', 'taskvas', 'SKILL.md')
  );
  assert.equal(skillInstallPath(SKILL_TARGETS[3], { home }), path.join(home, '.hermes', 'skills', 'taskvas', 'SKILL.md'));
  assert.equal(
    skillInstallPath(SKILL_TARGETS[4], { home }),
    path.join(home, '.config', 'opencode', 'skills', 'taskvas', 'SKILL.md')
  );
});

test('agent lists and interactive selections accept ids, aliases, numbers, all, and none', () => {
  assert.deepEqual(
    parseAgentList('codex,claude-code, antigravity,hermes,open-code').map((target) => target.id),
    ['codex', 'claude', 'antigravity', 'hermes', 'opencode']
  );
  assert.deepEqual(
    parseAgentList(['Claude Code', 'OPENCODE', 'claude']).map((target) => target.id),
    ['claude', 'opencode']
  );
  assert.throws(() => parseAgentList('vscode'), /Unknown agent "vscode"/);

  assert.deepEqual(
    parseAgentSelection('1, 3 3', SKILL_TARGETS).map((target) => target.id),
    ['codex', 'antigravity']
  );
  assert.deepEqual(
    parseAgentSelection('ALL', SKILL_TARGETS).map((target) => target.id),
    ['codex', 'claude', 'antigravity', 'hermes', 'opencode']
  );
  assert.deepEqual(parseAgentSelection('none', SKILL_TARGETS), []);
  assert.deepEqual(parseAgentSelection('   ', SKILL_TARGETS), []);
  assert.throws(() => parseAgentSelection('9', SKILL_TARGETS), /Unknown choice "9"/);
  assert.throws(() => parseAgentSelection('codex,nope', SKILL_TARGETS), /Unknown choice "nope"/);

  const menu = formatAgentMenu(SKILL_TARGETS, { home: path.join(os.tmpdir(), 'fake-home') });
  for (const label of ['Codex', 'Claude Code', 'Antigravity', 'Hermes', 'OpenCode']) {
    assert.match(menu, new RegExp(`${label.padEnd(12)}`));
  }
  assert.match(menu, /"all"/);
  assert.match(menu, /"none"/);
});

test('installSkill copies SKILL.md into each chosen agent directory idempotently', (t) => {
  const home = makeTempDir('taskvas-skill-home-');
  t.after(() => removeDir(home));

  const first = installSkill({
    home,
    targets: parseAgentList('codex,claude'),
  });
  assert.deepEqual(
    first.map((result) => [result.id, result.status]),
    [
      ['codex', 'installed'],
      ['claude', 'installed'],
    ]
  );
  for (const target of parseAgentList('codex,claude')) {
    assert.equal(fs.readFileSync(skillInstallPath(target, { home }), 'utf8'), SKILL);
  }
  assert.equal(fs.existsSync(skillInstallPath(SKILL_TARGETS[2], { home })), false);

  const second = installSkill({ home, targets: parseAgentList('codex,claude') });
  assert.deepEqual(
    second.map((result) => result.status),
    ['unchanged', 'unchanged']
  );

  fs.writeFileSync(skillInstallPath(SKILL_TARGETS[0], { home }), 'old skill');
  const third = installSkill({ home, targets: parseAgentList('codex') });
  assert.equal(third[0].status, 'updated');
  assert.equal(fs.readFileSync(skillInstallPath(SKILL_TARGETS[0], { home }), 'utf8'), SKILL);

  const status = skillStatus({ home });
  assert.deepEqual(
    status.map((result) => [result.id, result.status]),
    [
      ['codex', 'installed'],
      ['claude', 'installed'],
      ['antigravity', 'missing'],
      ['hermes', 'missing'],
      ['opencode', 'missing'],
    ]
  );
});

test('chooseAgents reads a numbered selection from an input stream', async () => {
  const { Readable } = await import('node:stream');
  const input = Readable.from(['9\n2,5\n']);
  let output = '';
  const sink = { write: (chunk) => { output += chunk; return true; } };
  const targets = await chooseAgents({ input, output: sink, targets: SKILL_TARGETS, home: '/tmp/home' });
  assert.deepEqual(
    targets.map((target) => target.id),
    ['claude', 'opencode']
  );
  assert.match(output, /Unknown choice "9"/);
  assert.match(output, /Claude Code/);
});

test('skill source is the packaged SKILL.md with valid frontmatter', () => {
  assert.equal(skillSourcePath(), path.join(ROOT, 'SKILL.md'));
  assert.match(SKILL, /^---\r?\n[\s\S]*?name:\s*taskvas\b/);
});

test('CLI skill install and status work with --agents, --all, and --home', (t) => {
  const home = makeTempDir('taskvas-skill-cli-');
  t.after(() => removeDir(home));

  const install = runCli(['skill', 'install', '--agents', 'codex,antigravity,hermes', '--home', home]);
  assert.equal(install.status, 0, install.stderr);
  assert.match(install.stdout, /Codex\s+installed/);
  assert.match(install.stdout, /Antigravity\s+installed/);
  assert.match(install.stdout, /Hermes\s+installed/);
  assert.equal(fs.readFileSync(path.join(home, '.codex', 'skills', 'taskvas', 'SKILL.md'), 'utf8'), SKILL);
  assert.equal(
    fs.readFileSync(path.join(home, '.gemini', 'config', 'skills', 'taskvas', 'SKILL.md'), 'utf8'),
    SKILL
  );
  assert.equal(
    fs.readFileSync(path.join(home, '.gemini', 'antigravity-cli', 'skills', 'taskvas', 'SKILL.md'), 'utf8'),
    SKILL
  );
  assert.equal(fs.readFileSync(path.join(home, '.hermes', 'skills', 'taskvas', 'SKILL.md'), 'utf8'), SKILL);
  assert.equal(fs.existsSync(path.join(home, '.claude')), false);

  const status = runCli(['skill', 'status', '--home', home]);
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stdout, /Codex\s+installed/);
  assert.match(status.stdout, /Antigravity\s+installed/);
  assert.match(status.stdout, /antigravity-cli/);
  assert.match(status.stdout, /Claude Code\s+missing/);
  assert.match(status.stdout, /OpenCode\s+missing/);

  const all = runCli(['skill', 'install', '--all', '--home', home]);
  assert.equal(all.status, 0, all.stderr);
  assert.match(all.stdout, /Claude Code\s+installed/);
  assert.match(all.stdout, /OpenCode\s+installed/);
  for (const target of SKILL_TARGETS) {
    assert.equal(fs.readFileSync(skillInstallPath(target, { home }), 'utf8'), SKILL);
  }
  assert.equal(
    fs.readFileSync(path.join(home, '.gemini', 'antigravity-cli', 'skills', 'taskvas', 'SKILL.md'), 'utf8'),
    SKILL
  );

  const bad = runCli(['skill', 'install', '--agents', 'vscode', '--home', home]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown agent "vscode"/);
});

test('CLI skill install prompts when no agents are passed and accepts piped choices', (t) => {
  const home = makeTempDir('taskvas-skill-prompt-');
  t.after(() => removeDir(home));

  const child = spawnSync(process.execPath, [BIN, 'skill', 'install', '--home', home], {
    input: '2,5\n',
    encoding: 'utf8',
    env: { ...process.env, TASKVAS_HOME: '' },
  });
  assert.equal(child.status, 0, child.stderr);
  assert.match(child.stdout, /Install the @taskvas AI skill for which agents\?/);
  assert.match(child.stdout, /2\. Claude Code/);
  assert.match(child.stdout, /5\. OpenCode/);
  assert.match(child.stdout, /Claude Code\s+installed/);
  assert.match(child.stdout, /OpenCode\s+installed/);
  assert.equal(fs.readFileSync(path.join(home, '.claude', 'skills', 'taskvas', 'SKILL.md'), 'utf8'), SKILL);
  assert.equal(
    fs.readFileSync(path.join(home, '.config', 'opencode', 'skills', 'taskvas', 'SKILL.md'), 'utf8'),
    SKILL
  );
  assert.equal(fs.existsSync(path.join(home, '.codex')), false);

  const skip = spawnSync(process.execPath, [BIN, 'skill', 'install', '--home', home], {
    input: 'none\n',
    encoding: 'utf8',
  });
  assert.equal(skip.status, 0, skip.stderr);
  assert.match(skip.stdout, /No agents selected; nothing installed\./);
});

test('global postinstall detection and help text expose the skill installer', () => {
  assert.equal(isGlobalInstall({}), false);
  assert.equal(isGlobalInstall({ npm_config_global: 'false' }), false);
  assert.equal(isGlobalInstall({ npm_config_global: 'true' }), true);
  assert.equal(isGlobalInstall({ npm_config_global: '1' }), true);
  assert.equal(isGlobalInstall({ npm_config_location: 'global' }), true);

  const help = runCli(['help']);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /skill install/);
  assert.match(help.stdout, /Codex, Claude Code, Antigravity, Hermes, or OpenCode/);
  assert.match(help.stdout, /skill status/);

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.postinstall, 'node bin/postinstall.js');
  assert.ok(fs.existsSync(path.join(ROOT, 'bin', 'postinstall.js')));
});
