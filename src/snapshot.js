import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ensureHub } from './hub.js';

function runGit(git, args, cwd) {
  return spawnSync(git, args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
  });
}

function gitError(result, fallback) {
  if (result.error) return result.error.message;
  const text = `${result.stderr || ''}\n${result.stdout || ''}`.trim();
  return text || fallback;
}

export function snapshotHub(hubDir, label = 'snapshot', { now = new Date(), git = 'git' } = {}) {
  try {
    ensureHub(hubDir);

    const probe = runGit(git, ['--version'], hubDir);
    if (probe.error || probe.status !== 0) {
      return { ok: false, error: probe.error ? probe.error.message : gitError(probe, 'git is not available') };
    }

    if (!fs.existsSync(path.join(hubDir, '.git'))) {
      const init = runGit(git, ['init'], hubDir);
      if (init.error || init.status !== 0) {
        return { ok: false, error: gitError(init, 'git init failed') };
      }
    }

    const add = runGit(git, ['add', '-A'], hubDir);
    if (add.error || add.status !== 0) {
      return { ok: false, error: gitError(add, 'git add failed') };
    }

    const diff = runGit(git, ['diff', '--cached', '--quiet'], hubDir);
    if (diff.error || (diff.status !== 0 && diff.status !== 1)) {
      return { ok: false, error: gitError(diff, 'git diff failed') };
    }
    if (diff.status === 0) {
      return { ok: true, commit: null, message: 'nothing to commit' };
    }

    const message = `snapshot: ${label} (${now.toISOString()})`;
    const commit = runGit(
      git,
      [
        '-c',
        'user.name=taskvas',
        '-c',
        'user.email=taskvas@localhost',
        'commit',
        '-m',
        message,
        '--no-verify',
      ],
      hubDir
    );
    if (commit.error || commit.status !== 0) {
      return { ok: false, error: gitError(commit, 'git commit failed') };
    }

    const rev = runGit(git, ['rev-parse', '--short', 'HEAD'], hubDir);
    const hash = rev.status === 0 ? rev.stdout.trim() : null;
    return { ok: true, commit: hash, message };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}
