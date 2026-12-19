import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

export const SKILL_NAME = 'taskvas';

/**
 * Agent skill locations, checked against each tool's current docs:
 * - Codex CLI reads personal skills from ~/.codex/skills/<name>/SKILL.md
 * - Claude Code reads ~/.claude/skills/<name>/SKILL.md
 * - Antigravity IDE reads global skills from ~/.gemini/config/skills/<name>/SKILL.md
 * - Antigravity CLI reads skills from ~/.gemini/antigravity-cli/skills/<name>/SKILL.md
 * - Hermes Agent reads ~/.hermes/skills/<name>/SKILL.md
 * - OpenCode reads ~/.config/opencode/skills/<name>/SKILL.md
 */
export const SKILL_TARGETS = [
  {
    id: 'codex',
    label: 'Codex',
    aliases: ['openai-codex', 'openai'],
    dir: (home) => path.join(home, '.codex', 'skills', SKILL_NAME),
  },
  {
    id: 'claude',
    label: 'Claude Code',
    aliases: ['claude-code', 'claudecode'],
    dir: (home) => path.join(home, '.claude', 'skills', SKILL_NAME),
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    aliases: ['anti-gravity', 'google-antigravity'],
    dir: (home) => path.join(home, '.gemini', 'config', 'skills', SKILL_NAME),
    extraDirs: (home) => [path.join(home, '.gemini', 'antigravity-cli', 'skills', SKILL_NAME)],
  },
  {
    id: 'hermes',
    label: 'Hermes',
    aliases: ['hermes-agent'],
    dir: (home) => path.join(home, '.hermes', 'skills', SKILL_NAME),
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    aliases: ['open-code'],
    dir: (home) => path.join(home, '.config', 'opencode', 'skills', SKILL_NAME),
  },
];

export function skillSourcePath() {
  return fileURLToPath(new URL('../SKILL.md', import.meta.url));
}

function normalizeAgentToken(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function findSkillTarget(token, targets = SKILL_TARGETS) {
  const needle = normalizeAgentToken(token);
  if (!needle) return null;
  return (
    targets.find(
      (target) =>
        normalizeAgentToken(target.id) === needle ||
        normalizeAgentToken(target.label) === needle ||
        target.aliases.some((alias) => normalizeAgentToken(alias) === needle)
    ) || null
  );
}

export function parseAgentList(value, targets = SKILL_TARGETS) {
  const rawParts = Array.isArray(value) ? value : [value];
  const picked = [];
  const add = (part) => {
    const target = findSkillTarget(part, targets);
    if (!target) {
      throw new Error(
        `Unknown agent "${part}". Choose from: ${targets.map((item) => item.id).join(', ')}.`
      );
    }
    if (!picked.some((item) => item.id === target.id)) picked.push(target);
  };
  for (const rawPart of rawParts) {
    const text = String(rawPart ?? '').trim();
    if (!text) continue;
    if (findSkillTarget(text, targets)) {
      add(text);
      continue;
    }
    for (const part of text.split(/[\s,]+/).filter(Boolean)) add(part);
  }
  return picked;
}

export function parseAgentSelection(input, targets = SKILL_TARGETS) {
  const raw = String(input ?? '').trim();
  if (!raw) return [];
  const lowered = normalizeAgentToken(raw);
  if (lowered === 'none' || lowered === 'skip') return [];
  if (lowered === 'all' || raw === '*') return [...targets];
  const tokens = raw.split(/[\s,]+/).filter(Boolean);
  const picked = [];
  for (const token of tokens) {
    let target = null;
    if (/^\d+$/.test(token)) {
      const index = Number(token) - 1;
      target = index >= 0 && index < targets.length ? targets[index] : null;
    } else {
      target = findSkillTarget(token, targets);
    }
    if (!target) {
      throw new Error(
        `Unknown choice "${token}". Use 1-${targets.length}, "all", or "none".`
      );
    }
    if (!picked.some((item) => item.id === target.id)) picked.push(target);
  }
  return picked;
}

export function skillInstallPaths(target, { home = os.homedir() } = {}) {
  const dirs = [target.dir(home)];
  if (typeof target.extraDirs === 'function') dirs.push(...target.extraDirs(home));
  return dirs.map((dir) => path.join(dir, 'SKILL.md'));
}

export function skillInstallPath(target, options = {}) {
  return skillInstallPaths(target, options)[0];
}

export function formatAgentMenu(targets = SKILL_TARGETS, { home = os.homedir() } = {}) {
  const lines = ['Install the @taskvas AI skill for which agents?', ''];
  targets.forEach((target, index) => {
    lines.push(`  ${index + 1}. ${target.label.padEnd(12)} ${skillInstallPath(target, { home })}`);
  });
  lines.push('', `Choose 1-${targets.length} separated by commas, or "all", or "none".`);
  return `${lines.join('\n')}\n`;
}

function skillFileState(file, content) {
  if (!fs.existsSync(file)) return 'missing';
  try {
    return fs.readFileSync(file, 'utf8') === content ? 'unchanged' : 'outdated';
  } catch {
    return 'outdated';
  }
}

export function installSkill({
  source = skillSourcePath(),
  targets = SKILL_TARGETS,
  home = os.homedir(),
  dryRun = false,
} = {}) {
  const content = fs.readFileSync(source, 'utf8');
  if (!/^---\r?\n[\s\S]*?\bname:\s*taskvas\b/.test(content)) {
    throw new Error(`Skill source ${source} is not a valid Taskvas SKILL.md.`);
  }
  const results = [];
  for (const target of targets) {
    const files = skillInstallPaths(target, { home });
    const before = files.map((file) => skillFileState(file, content));
    if (!dryRun) {
      files.forEach((file, index) => {
        if (before[index] === 'unchanged') return;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content, 'utf8');
      });
    }
    let status;
    if (dryRun) {
      if (before.every((state) => state === 'unchanged')) status = 'unchanged';
      else if (before.includes('outdated')) status = 'outdated';
      else status = 'missing';
    } else if (before.every((state) => state === 'unchanged')) {
      status = 'unchanged';
    } else if (before.includes('missing')) {
      status = 'installed';
    } else {
      status = 'updated';
    }
    results.push({
      id: target.id,
      label: target.label,
      path: files[0],
      paths: files,
      status,
    });
  }
  return results;
}

export function skillStatus({ home = os.homedir(), targets = SKILL_TARGETS, source = skillSourcePath() } = {}) {
  const content = fs.readFileSync(source, 'utf8');
  return targets.map((target) => {
    const files = skillInstallPaths(target, { home });
    const states = files.map((file) => skillFileState(file, content));
    let status;
    if (states.every((state) => state === 'unchanged')) status = 'installed';
    else if (states.every((state) => state === 'missing')) status = 'missing';
    else if (states.includes('outdated')) status = 'outdated';
    else status = 'partial';
    return {
      id: target.id,
      label: target.label,
      path: files[0],
      paths: files,
      status,
    };
  });
}

function formatSkillResults(results) {
  const lines = [];
  for (const result of results) {
    const paths = result.paths && result.paths.length ? result.paths : [result.path];
    lines.push(`  ${result.label.padEnd(12)} ${result.status.padEnd(10)} ${paths[0]}`);
    for (const extra of paths.slice(1)) {
      lines.push(`  ${''.padEnd(12)} ${''.padEnd(10)} ${extra}`);
    }
  }
  return lines.join('\n');
}

export function formatInstallResults(results) {
  return formatSkillResults(results);
}

export function formatSkillStatus(results) {
  return formatSkillResults(results);
}

export async function chooseAgents({
  input = process.stdin,
  output = process.stdout,
  targets = SKILL_TARGETS,
  home = os.homedir(),
} = {}) {
  const terminal = Boolean(input.isTTY && output.isTTY);
  const rl = readline.createInterface({ input, output, terminal });
  output.write(formatAgentMenu(targets, { home }));
  if (terminal) {
    rl.setPrompt('Agents: ');
    rl.prompt();
  }
  try {
    for await (const line of rl) {
      const answer = String(line ?? '').trim();
      if (answer === '') return [];
      try {
        const picked = parseAgentSelection(answer, targets);
        rl.close();
        return picked;
      } catch (error) {
        output.write(`${error.message}\n`);
        if (terminal) rl.prompt();
      }
    }
    return [];
  } finally {
    rl.close();
  }
}

export function isGlobalInstall(env = process.env) {
  const flag = String(env.npm_config_global ?? '').toLowerCase();
  if (flag === 'true' || flag === '1') return true;
  return String(env.npm_config_location ?? '').toLowerCase() === 'global';
}

export function postinstallHint() {
  return (
    'Taskvas: to teach your AI agent the @taskvas skill, run "taskvas skill install" ' +
    '(Codex, Claude Code, Antigravity, Hermes, OpenCode).'
  );
}
