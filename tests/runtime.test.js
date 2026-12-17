import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeTempDir, removeDir } from './helpers.js';

const binPath = fileURLToPath(new URL('../bin/taskvas.js', import.meta.url));

function runCli(args, options = {}) {
  const result = spawnSync(process.execPath, [binPath, ...args], {
    encoding: 'utf8',
    ...options,
  });
  return result;
}

function spawnServer(hub) {
  return spawn(
    process.execPath,
    [binPath, 'start', '--no-open', '--port', '0', '--hub', hub],
    { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
  );
}

function waitForRunning(child) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`server did not start in time: ${stdout}${stderr}`));
    }, 8000);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
      const match = /Taskvas running at (http:\/\/127\.0\.0\.1:\d+)/.exec(stdout);
      if (match) {
        clearTimeout(timer);
        resolve({ url: match[1], stdout: () => stdout });
      }
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited early (${code}): ${stderr}${stdout}`));
    });
  });
}

function waitForExit(child, timeoutMs = 6000) {
  return new Promise((resolve) => {
    if (child.exitCode !== null) return resolve(true);
    const timer = setTimeout(() => resolve(false), timeoutMs);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });
}

test('CLI: start records the running server, stop shuts it down, and stale records are cleaned', async (t) => {
  const root = makeTempDir();
  const hub = path.join(root, 'hub');
  let child = null;
  t.after(() => {
    if (child && child.exitCode === null) child.kill('SIGKILL');
    removeDir(root);
  });

  child = spawnServer(hub);
  const { url } = await waitForRunning(child);

  const recordPath = path.join(hub, 'server.json');
  const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
  assert.equal(record.pid, child.pid);
  assert.equal(record.url, url);
  assert.equal(typeof record.port, 'number');

  const health = await fetch(`${url}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);

  const duplicate = runCli(['start', '--no-open', '--port', '0', '--hub', hub]);
  assert.equal(duplicate.status, 1);
  assert.match(duplicate.stderr, /already running/i);

  const stopped = runCli(['stop', '--hub', hub]);
  assert.equal(stopped.status, 0, stopped.stderr);
  assert.match(stopped.stdout, /Stopped Taskvas at http:\/\/127\.0\.0\.1:\d+/);
  assert.equal(await waitForExit(child), true);
  assert.equal(fs.existsSync(recordPath), false);
  await assert.rejects(fetch(`${url}/api/health`));

  const again = runCli(['stop', '--hub', hub]);
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Taskvas is not running\./);

  assert.match(runCli(['stop', 'extra', '--hub', hub]).stderr, /does not take positional arguments/);
  assert.match(runCli(['help']).stdout, /stop\s+Stop the local web server/);

  const dead = spawnSync(process.execPath, ['-e', 'process.exit(0)']);
  fs.writeFileSync(recordPath, JSON.stringify({ pid: dead.pid, url: 'http://127.0.0.1:9' }));
  const stale = runCli(['stop', '--hub', hub]);
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stdout, /Taskvas is not running \(removed stale server record\)\./);
  assert.equal(fs.existsSync(recordPath), false);

  fs.writeFileSync(recordPath, '{ broken');
  const malformed = runCli(['stop', '--hub', hub]);
  assert.equal(malformed.status, 0, malformed.stderr);
  assert.match(malformed.stdout, /removed stale server record/);
  assert.equal(fs.existsSync(recordPath), false);
});
