import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const binPath = fileURLToPath(new URL('../bin/taskvas.js', import.meta.url));

export function makeTempDir(prefix = 'taskvas-test-') {
  return fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefix)));
}

export function removeDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

export function runCli(args, { cwd, hub, env = {} } = {}) {
  const childEnv = { ...process.env, ...env };
  delete childEnv.TASKVAS_HOME;
  if (hub) childEnv.TASKVAS_HOME = hub;
  return spawnSync(process.execPath, [binPath, ...args], {
    cwd,
    env: childEnv,
    encoding: 'utf8',
  });
}
