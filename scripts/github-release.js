#!/usr/bin/env node
// After `npm publish` succeeds, tag the current commit and publish a GitHub
// release using the matching CHANGELOG.md section as release notes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT_PATH = fileURLToPath(import.meta.url);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseRepository(pkg) {
  const raw = typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url;
  if (!raw) throw new Error('package.json is missing repository.url');
  let url = raw.trim().replace(/^git\+/, '');
  const ssh = url.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/](.+)$/);
  if (ssh) {
    url = `https://${ssh[1]}/${ssh[2].replace(/\.git$/, '')}`;
  } else {
    url = url.replace(/\/+$/, '').replace(/\.git$/, '');
  }
  const match = url.match(/^https?:\/\/([^/]+)\/([^/]+)\/([^/]+)$/);
  if (!match) throw new Error(`Unsupported repository URL: ${raw}`);
  const [, host, owner, repo] = match;
  return { host, slug: `${owner}/${repo}`, url: `https://${host}/${owner}/${repo}` };
}

export function extractChangelogSection(markdown, version) {
  const lines = markdown.split(/\r?\n/);
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\](?:\\s+-\\s+.*)?\\s*$`);
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s/.test(lines[i]) || /^\[[^\]]+\]:\s+\S/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const body = lines.slice(start + 1, end).join('\n').trim();
  return body || null;
}

function displayName(pkg) {
  return pkg.name.charAt(0).toUpperCase() + pkg.name.slice(1);
}

function binCommand(pkg) {
  if (typeof pkg.bin === 'string') return pkg.name;
  if (pkg.bin && typeof pkg.bin === 'object') return Object.keys(pkg.bin)[0] || pkg.name;
  return pkg.name;
}

function formatSectionForRelease(section) {
  const lines = section.split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (/^###\s+/.test(lines[i])) {
      if (out.length > 0 && out[out.length - 1].trim() !== '') out.push('');
      out.push(`## ${lines[i].replace(/^###\s+/, '')}`);
      if (lines[i + 1] !== undefined && lines[i + 1].trim() !== '') out.push('');
    } else {
      out.push(lines[i]);
    }
  }
  return out.join('\n').trim();
}

export function buildReleaseNotes({ pkg, version, section, repo, previousTag }) {
  const tag = `v${version}`;
  const install = [
    '## Install',
    '',
    '```sh',
    `npm install -g ${pkg.name}`,
    `${binCommand(pkg)} help`,
    '```',
  ].join('\n');
  const parts = [
    `# ${displayName(pkg)} ${tag}`,
    formatSectionForRelease(section),
    install,
    `Full changelog: [CHANGELOG.md](${repo.url}/blob/${tag}/CHANGELOG.md)`,
  ];
  if (previousTag) {
    parts.push(`**Full Changelog**: ${repo.url}/compare/${previousTag}...${tag}`);
  }
  return `${parts.join('\n\n')}\n`;
}

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: 'utf8', ...options });
}

function runChecked(command, args, description, options = {}) {
  const result = run(command, args, options);
  if (result.error?.code === 'ENOENT') {
    throw new Error(`${command} is not installed or not on PATH (needed to ${description})`);
  }
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim();
    throw new Error(`${description} failed${detail ? `: ${detail}` : ''}`);
  }
  return result;
}

function git(args) {
  return run('git', ['-C', ROOT, ...args]);
}

function gitChecked(args, description) {
  return runChecked('git', ['-C', ROOT, ...args], description);
}

function tagExists(tag) {
  return git(['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`]).status === 0;
}

function findPreviousTag(currentTag) {
  const result = git(['tag', '--merged', 'HEAD', '--list', 'v*', '--sort=-v:refname']);
  if (result.status !== 0) return null;
  return (
    result.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((tag) => tag && tag !== currentTag && /^v\d/.test(tag)) || null
  );
}

function warnIfBranchAhead(tag) {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']);
  if (branch.status !== 0 || upstream.status !== 0) {
    console.warn(`Note: no upstream branch configured; remember to push your branch so it matches ${tag}.`);
    return;
  }
  const count = git(['rev-list', '--count', '@{upstream}..HEAD']);
  const ahead = Number(count.stdout?.trim() || 0);
  if (ahead > 0) {
    console.warn(
      `Note: HEAD is ${ahead} commit(s) ahead of ${upstream.stdout.trim()}; push your branch to keep it in sync with ${tag}.`
    );
  }
}

function main() {
  if (process.env.npm_config_dry_run === 'true') {
    console.log('Skipping GitHub release during npm dry run.');
    return;
  }
  const dryRun = process.argv.includes('--dry-run');

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const version = pkg.version;
  if (!version || !/^\d+\.\d+\.\d+(?:[-+].*)?$/.test(version)) {
    throw new Error(`package.json has an invalid version: ${version}`);
  }
  const tag = `v${version}`;
  const repo = parseRepository(pkg);
  const title = `${displayName(pkg)} ${tag}`;

  const top = git(['rev-parse', '--show-toplevel']);
  if (top.status !== 0) {
    throw new Error('Not inside a git repository. Run this from the taskvas checkout.');
  }

  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  const section = extractChangelogSection(changelog, version);
  if (!section) {
    throw new Error(
      `CHANGELOG.md has no "## [${version}]" section. Add release notes for ${version} and retry with "npm run release:github".`
    );
  }

  const previousTag = findPreviousTag(tag);
  const notes = buildReleaseNotes({ pkg, version, section, repo, previousTag });

  if (dryRun) {
    console.log(`[dry-run] tag: ${tag}${tagExists(tag) ? ' (exists)' : ''}`);
    console.log(`[dry-run] title: ${title}`);
    console.log(`[dry-run] repository: ${repo.slug}`);
    console.log(`[dry-run] previous tag: ${previousTag || '(none)'}`);
    console.log('\n--- release notes ---\n');
    process.stdout.write(notes);
    return;
  }

  const status = gitChecked(['status', '--porcelain'], 'check working tree');
  if (status.stdout.trim()) {
    const dirty = status.stdout.trim().split(/\r?\n/).slice(0, 20).join('\n');
    throw new Error(
      `Working tree has uncommitted changes, refusing to tag ${tag}:\n${dirty}\nCommit or stash them, then retry with "npm run release:github".`
    );
  }

  if (tagExists(tag)) {
    console.log(`Tag ${tag} already exists; using it.`);
  } else {
    gitChecked(['tag', '-a', tag, '-m', title], `create tag ${tag}`);
    console.log(`Created annotated tag ${tag}.`);
  }
  gitChecked(['push', 'origin', `refs/tags/${tag}`], `push tag ${tag} to origin`);
  console.log(`Pushed tag ${tag} to origin.`);

  const existing = run('gh', [
    'release',
    'view',
    tag,
    '--repo',
    repo.slug,
    '--json',
    'url',
    '--jq',
    '.url',
  ]);
  if (existing.error?.code === 'ENOENT') {
    throw new Error(
      'GitHub CLI (gh) is not installed or not on PATH. Install it and run "gh auth login", then retry with "npm run release:github".'
    );
  }
  if (existing.error) throw existing.error;
  if (existing.status === 0) {
    console.log(`GitHub release ${tag} already exists: ${existing.stdout.trim()}`);
    warnIfBranchAhead(tag);
    return;
  }
  if (!/release not found/i.test(existing.stderr || '')) {
    const detail = (existing.stderr || existing.stdout || '').trim();
    throw new Error(`Could not check existing GitHub release for ${tag}${detail ? `: ${detail}` : ''}`);
  }

  const prerelease = version.split('+')[0].includes('-');
  const args = [
    'release',
    'create',
    tag,
    '--repo',
    repo.slug,
    '--title',
    title,
    '--notes-file',
    '-',
    '--verify-tag',
  ];
  if (prerelease) args.push('--prerelease');
  const created = runChecked('gh', args, `create GitHub release ${tag}`, { input: notes });
  console.log(`Created GitHub release: ${created.stdout.trim()}`);
  warnIfBranchAhead(tag);
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(SCRIPT_PATH);
  } catch {
    return false;
  }
}

if (isMainModule()) {
  try {
    main();
  } catch (error) {
    console.error(`GitHub release failed: ${error.message}`);
    console.error(
      'If the npm package was already published, fix the issue and retry with "npm run release:github".'
    );
    process.exitCode = 1;
  }
}
