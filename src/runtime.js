import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { writeJsonAtomic } from './hub.js';

const POLL_MS = 40;

export function runtimeFile(hubDir) {
  return path.join(hubDir, 'server.json');
}

export function readRuntime(hubDir) {
  let text;
  try {
    text = fs.readFileSync(runtimeFile(hubDir), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { invalid: true };
  }
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !Number.isInteger(data.pid) ||
    data.pid <= 0 ||
    typeof data.url !== 'string' ||
    !data.url
  ) {
    return { invalid: true };
  }
  return data;
}

export function writeRuntime(hubDir, record) {
  fs.mkdirSync(hubDir, { recursive: true });
  writeJsonAtomic(runtimeFile(hubDir), record);
}

export function removeRuntime(hubDir, pid) {
  if (pid !== undefined) {
    const existing = readRuntime(hubDir);
    if (existing && !existing.invalid && existing.pid !== pid) return false;
  }
  fs.rmSync(runtimeFile(hubDir), { force: true });
  return true;
}

export function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function checkHealth(url, timeoutMs = 700) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      resolve(ok);
    };
    const req = http.get(`${url}/api/health`, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        if (res.statusCode !== 200) return finish(false);
        try {
          const data = JSON.parse(body);
          finish(Boolean(data && data.ok === true));
        } catch {
          finish(false);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy();
      finish(false);
    });
    req.on('error', () => finish(false));
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForExit(pid, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isProcessAlive(pid)) return true;
    await wait(POLL_MS);
  }
  return !isProcessAlive(pid);
}

// Returns the live record for this hub, clearing stale records left by a crash.
export async function findRunningServer(hubDir) {
  const record = readRuntime(hubDir);
  if (!record) return null;
  if (record.invalid || !isProcessAlive(record.pid)) {
    removeRuntime(hubDir);
    return null;
  }
  const healthy = await checkHealth(record.url);
  if (!healthy) {
    removeRuntime(hubDir);
    return null;
  }
  return record;
}

export async function stopServer({ hubDir, timeoutMs = 4000 } = {}) {
  const record = readRuntime(hubDir);
  if (!record) return { stopped: false, reason: 'not-running' };
  if (record.invalid) {
    removeRuntime(hubDir);
    return { stopped: false, reason: 'stale' };
  }
  if (!isProcessAlive(record.pid) || !(await checkHealth(record.url))) {
    removeRuntime(hubDir);
    return { stopped: false, reason: 'stale', pid: record.pid };
  }
  try {
    process.kill(record.pid, 'SIGTERM');
  } catch (error) {
    if (error.code === 'ESRCH') {
      removeRuntime(hubDir);
      return { stopped: false, reason: 'stale', pid: record.pid };
    }
    throw new Error(`Could not stop Taskvas (pid ${record.pid}): ${error.message}`);
  }
  let exited = await waitForExit(record.pid, timeoutMs);
  if (!exited) {
    try {
      process.kill(record.pid, 'SIGKILL');
    } catch {
      // Already gone or not permitted; the check below reports the outcome.
    }
    exited = await waitForExit(record.pid, 1000);
  }
  if (!exited) {
    throw new Error(`Taskvas (pid ${record.pid}) did not stop.`);
  }
  removeRuntime(hubDir);
  return { stopped: true, pid: record.pid, url: record.url };
}
