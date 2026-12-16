import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function defaultHubDir() {
  return path.join(os.homedir(), '.taskvas');
}

export function resolveHubDir({ hub, env = process.env } = {}) {
  return path.resolve(hub || env.TASKVAS_HOME || defaultHubDir());
}

export function validateSlug(slug) {
  if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
    throw new Error(
      `Invalid slug ${JSON.stringify(slug)}: use lowercase letters, digits and dashes (max 63 chars).`
    );
  }
  return slug;
}

export function slugify(name) {
  const slug = String(name)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/g, '');
  if (!slug) throw new Error(`Cannot derive a slug from ${JSON.stringify(name)}.`);
  return slug;
}

export function ensureHub(hubDir) {
  fs.mkdirSync(path.join(hubDir, 'projects'), { recursive: true });
  fs.mkdirSync(path.join(hubDir, 'archive'), { recursive: true });
  return hubDir;
}

export function pathKey(target) {
  const resolved = path.resolve(target);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function isInside(parent, child) {
  const parentKey = pathKey(parent);
  const childKey = pathKey(child);
  if (childKey === parentKey) return true;
  const prefix = parentKey.endsWith(path.sep) ? parentKey : parentKey + path.sep;
  return childKey.startsWith(prefix);
}

export function linksFile(hubDir) {
  return path.join(hubDir, 'links.json');
}

export function readLinks(hubDir) {
  const data = readJson(linksFile(hubDir), {});
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Malformed links file: ${linksFile(hubDir)}`);
  }
  return data;
}

export function writeLinks(hubDir, links) {
  ensureHub(hubDir);
  writeJsonAtomic(linksFile(hubDir), links);
}

export function findLinkedProject(links, cwd) {
  let match = null;
  for (const [linkedPath, slug] of Object.entries(links)) {
    if (typeof slug !== 'string' || !isInside(linkedPath, cwd)) continue;
    const length = pathKey(linkedPath).length;
    if (!match || length > match.length) match = { slug, length };
  }
  return match ? match.slug : null;
}

export function readJson(file, fallback = undefined) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      if (fallback !== undefined) return fallback;
      throw new Error(`File not found: ${file}`);
    }
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${file}: ${error.message}`);
  }
}

export function writeFileAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, data);
  try {
    fs.renameSync(tmp, file);
  } catch (error) {
    removePath(tmp);
    throw error;
  }
}

export function writeJsonAtomic(file, value) {
  writeFileAtomic(file, `${JSON.stringify(value, null, 2)}\n`);
}

const RETRYABLE_REMOVE_CODES = new Set(['EPERM', 'EACCES', 'EBUSY', 'ENOTEMPTY']);

function makeTreeWritable(target) {
  let stat;
  try {
    stat = fs.lstatSync(target);
  } catch {
    return;
  }
  if (stat.isDirectory()) {
    let entries = [];
    try {
      entries = fs.readdirSync(target);
    } catch {
      entries = [];
    }
    for (const name of entries) makeTreeWritable(path.join(target, name));
    try {
      fs.chmodSync(target, 0o700);
    } catch {
      // Best-effort: the retry loop below still runs.
    }
  } else {
    try {
      fs.chmodSync(target, 0o600);
    } catch {
      // Best-effort.
    }
  }
}

export function removePath(target, { recursive = false } = {}) {
  const baseOptions = { force: true, maxRetries: 10, retryDelay: 100 };
  const options = recursive ? { ...baseOptions, recursive: true } : baseOptions;
  try {
    fs.rmSync(target, options);
    return;
  } catch (error) {
    if (!RETRYABLE_REMOVE_CODES.has(error.code)) throw error;
    if (!fs.existsSync(target)) return;
  }
  // Windows can transiently fail with EPERM/EBUSY (indexers, antivirus, open handles).
  // Give it more time and clear read-only bits before a final attempt.
  if (recursive) makeTreeWritable(target);
  else {
    try {
      fs.chmodSync(target, 0o600);
    } catch {
      // Best-effort.
    }
  }
  fs.rmSync(target, {
    ...options,
    maxRetries: 15,
    retryDelay: 200,
  });
}
