import fs from 'node:fs';
import path from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { badRequest, conflict, httpError, notFound } from './errors.js';
import {
  ensureHub,
  isInside,
  pathKey,
  readLinks,
  removePath,
  validateSlug,
  writeFileAtomic,
  writeLinks,
} from './hub.js';
import { readProject } from './projects.js';
import { snapshotHub } from './snapshot.js';

export const ARCHIVE_FORMAT = 1;

function safeRelativePath(value) {
  if (typeof value !== 'string' || !value) return null;
  if (value.includes('\\') || value.startsWith('/') || /^[a-zA-Z]:/.test(value)) return null;
  const parts = value.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) return null;
  return value;
}

function walkFiles(root, prefix, out) {
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const abs = path.join(root, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walkFiles(abs, rel, out);
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
}

export function collectProjectFiles(projectDir) {
  const files = [];
  const projectFile = path.join(projectDir, 'project.md');
  if (fs.existsSync(projectFile)) files.push('project.md');
  const canvasFile = path.join(projectDir, 'canvas.json');
  if (fs.existsSync(canvasFile)) files.push('canvas.json');
  const commentsFile = path.join(projectDir, 'comments.json');
  if (fs.existsSync(commentsFile)) files.push('comments.json');
  walkFiles(path.join(projectDir, 'tasks'), 'tasks', files);
  walkFiles(path.join(projectDir, 'prototypes'), 'prototypes', files);
  return files.sort((a, b) => a.localeCompare(b));
}

function countFromFiles(projectDir, files) {
  let tasks = 0;
  let done = 0;
  let prototypes = 0;
  for (const file of files) {
    if (/^tasks\/[^/]+\.json$/.test(file)) {
      tasks += 1;
      try {
        const task = JSON.parse(fs.readFileSync(path.join(projectDir, ...file.split('/')), 'utf8'));
        if (task && task.status === 'done') done += 1;
      } catch {
        // Broken task files are still archived; they just do not count as done.
      }
    }
    if (/^prototypes\/[^/]+\/[^/]+\/index\.html$/.test(file)) prototypes += 1;
  }
  return { tasks, done, prototypes };
}

export function validateManifest(value, source = 'archive.json') {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest(`${source}: manifest must be an object.`);
  }
  if (value.format !== ARCHIVE_FORMAT) {
    throw badRequest(`${source}: unsupported format ${JSON.stringify(value.format)}.`);
  }
  try {
    validateSlug(value.slug);
  } catch {
    throw badRequest(`${source}: invalid slug ${JSON.stringify(value.slug)}.`);
  }
  if (typeof value.name !== 'string' || !value.name.trim()) {
    throw badRequest(`${source}: missing project name.`);
  }
  if (typeof value.archivedAt !== 'string' || Number.isNaN(Date.parse(value.archivedAt))) {
    throw badRequest(`${source}: "archivedAt" must be an ISO date string.`);
  }
  if (typeof value.note !== 'string') throw badRequest(`${source}: "note" must be a string.`);
  if (!value.counts || typeof value.counts !== 'object' || Array.isArray(value.counts)) {
    throw badRequest(`${source}: "counts" must be an object.`);
  }
  for (const key of ['tasks', 'done', 'prototypes']) {
    const count = value.counts[key];
    if (!Number.isInteger(count) || count < 0) {
      throw badRequest(`${source}: counts.${key} must be a non-negative integer.`);
    }
  }
  if (!Array.isArray(value.files) || value.files.length === 0) {
    throw badRequest(`${source}: "files" must be a non-empty array.`);
  }
  const files = [];
  const seen = new Set();
  for (const raw of value.files) {
    const file = safeRelativePath(raw);
    if (!file) throw badRequest(`${source}: unsafe file path ${JSON.stringify(raw)}.`);
    if (seen.has(file)) throw badRequest(`${source}: duplicate file ${JSON.stringify(file)}.`);
    seen.add(file);
    files.push(file);
  }
  if (!seen.has('project.md')) throw badRequest(`${source}: manifest is missing project.md.`);
  const links = [];
  if (value.links !== undefined) {
    if (!Array.isArray(value.links)) {
      throw badRequest(`${source}: "links" must be an array of directory paths.`);
    }
    for (const raw of value.links) {
      if (typeof raw !== 'string' || !raw.trim()) {
        throw badRequest(`${source}: link paths must be non-empty strings.`);
      }
      if (!links.includes(raw)) links.push(raw);
    }
  }
  return {
    format: ARCHIVE_FORMAT,
    slug: value.slug,
    name: value.name,
    archivedAt: value.archivedAt,
    note: value.note,
    counts: {
      tasks: value.counts.tasks,
      done: value.counts.done,
      prototypes: value.counts.prototypes,
    },
    files,
    links,
  };
}

export function parseArchiveBuffer(buffer, source = 'archive zip') {
  let entries;
  try {
    entries = unzipSync(new Uint8Array(buffer));
  } catch (error) {
    throw badRequest(`Invalid zip (${source}): ${error.message}`);
  }
  const names = Object.keys(entries);
  for (const name of names) {
    if (name.endsWith('/')) continue;
    if (!safeRelativePath(name)) {
      throw badRequest(`Unsafe path in zip (${source}): ${JSON.stringify(name)}.`);
    }
  }
  if (!entries['archive.json']) throw badRequest(`Missing archive.json in ${source}.`);
  let raw;
  try {
    raw = JSON.parse(strFromU8(entries['archive.json']));
  } catch (error) {
    throw badRequest(`Invalid archive.json in ${source}: ${error.message}`);
  }
  const manifest = validateManifest(raw, `archive.json (${source})`);
  for (const file of manifest.files) {
    if (!entries[file]) {
      throw badRequest(`Archive ${source} is missing file from manifest: ${file}`);
    }
  }
  return { manifest, entries };
}

export function verifyArchiveFile(zipPath) {
  let buffer;
  try {
    buffer = fs.readFileSync(zipPath);
  } catch (error) {
    throw notFound(`Cannot read archive ${zipPath}: ${error.message}`);
  }
  return parseArchiveBuffer(buffer, path.basename(zipPath)).manifest;
}

function localDateParts(now) {
  const yyyy = String(now.getFullYear()).padStart(4, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return { yyyy, mm, dd };
}

function writeExclusive(tmp, dest, data) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(tmp, data);
  try {
    fs.copyFileSync(tmp, dest, fs.constants.COPYFILE_EXCL);
    return true;
  } catch (error) {
    if (error.code === 'EEXIST') return false;
    throw error;
  } finally {
    removePath(tmp);
  }
}

export function archiveProject(
  hubDir,
  slug,
  { note = '', now = new Date(), verifyArchive = verifyArchiveFile, snapshot = snapshotHub } = {}
) {
  ensureHub(hubDir);
  const project = readProject(hubDir, slug);
  const links = readLinks(hubDir);
  const linkedPaths = Object.entries(links)
    .filter(([, linkedSlug]) => linkedSlug === slug)
    .map(([linkedPath]) => linkedPath)
    .sort();
  const files = collectProjectFiles(project.dir);
  if (!files.includes('project.md')) throw badRequest(`Project "${slug}" has no project.md.`);
  const counts = countFromFiles(project.dir, files);
  const manifest = validateManifest({
    format: ARCHIVE_FORMAT,
    slug,
    name: project.name,
    archivedAt: now.toISOString(),
    note: String(note ?? ''),
    counts,
    files,
    links: linkedPaths,
  });
  const snapshotResult = snapshot(hubDir, `pre-archive ${slug}`, { now });

  const zipEntries = {
    'archive.json': strToU8(`${JSON.stringify(manifest, null, 2)}\n`),
  };
  for (const file of files) {
    const abs = path.join(project.dir, ...file.split('/'));
    zipEntries[file] = new Uint8Array(fs.readFileSync(abs));
  }
  const zipBuffer = Buffer.from(zipSync(zipEntries, { level: 6 }));

  const { yyyy, mm, dd } = localDateParts(now);
  const relativeDir = path.posix.join(yyyy, mm, dd);
  const dateDir = path.join(hubDir, 'archive', yyyy, mm, dd);

  let finalPath = null;
  let relativeFile = null;
  for (let attempt = 1; attempt <= 1000; attempt += 1) {
    const name = attempt === 1 ? `${slug}.zip` : `${slug}-${attempt}.zip`;
    const candidate = path.join(dateDir, name);
    const tmp = `${candidate}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    if (writeExclusive(tmp, candidate, zipBuffer)) {
      finalPath = candidate;
      relativeFile = path.posix.join(relativeDir, name);
      break;
    }
  }
  if (!finalPath) throw new Error(`Could not choose a unique archive file name for "${slug}".`);

  try {
    verifyArchive(finalPath);
  } catch (error) {
    removePath(finalPath);
    throw new Error(`Archive verification failed: ${error.message} Active project was left intact.`);
  }

  try {
    removePath(project.dir, { recursive: true });
  } catch (error) {
    throw new Error(
      `Archive was saved to ${relativeFile}, but the active project folder could not be removed (${error.code || error.message}). ` +
        'Close any program using it and remove it manually, or run archive again.'
    );
  }
  let changed = false;
  for (const [linkedPath, linkedSlug] of Object.entries(links)) {
    if (linkedSlug === slug) {
      delete links[linkedPath];
      changed = true;
    }
  }
  if (changed) writeLinks(hubDir, links);

  return {
    file: relativeFile,
    path: finalPath,
    manifest,
    snapshot: snapshotResult,
  };
}

export function listArchives(hubDir) {
  const root = path.join(hubDir, 'archive');
  const archives = [];
  const warnings = [];
  const files = [];
  walkFiles(root, '', files);
  for (const rel of files) {
    if (!rel.endsWith('.zip')) continue;
    const abs = path.join(root, ...rel.split('/'));
    try {
      const manifest = verifyArchiveFile(abs);
      archives.push({
        file: rel,
        path: abs,
        slug: manifest.slug,
        name: manifest.name,
        archivedAt: manifest.archivedAt,
        note: manifest.note,
        counts: manifest.counts,
        manifest,
        size: fs.statSync(abs).size,
      });
    } catch (error) {
      warnings.push({ file: rel, message: error.message });
    }
  }
  archives.sort((a, b) => a.file.localeCompare(b.file));
  warnings.sort((a, b) => a.file.localeCompare(b.file));
  return { archives, warnings };
}

export function resolveArchiveTarget(hubDir, target) {
  if (typeof target !== 'string' || !target.trim()) {
    throw badRequest('Archive target is required (a project slug or a .zip path).');
  }
  const looksLikeZip = target.toLowerCase().endsWith('.zip');
  const direct = path.resolve(target);
  if (looksLikeZip && fs.existsSync(direct) && fs.statSync(direct).isFile()) {
    return { path: direct, file: null };
  }
  if (looksLikeZip) {
    const insideHub = path.join(hubDir, 'archive', ...target.split(/[\\/]+/).filter(Boolean));
    if (fs.existsSync(insideHub) && fs.statSync(insideHub).isFile()) {
      return { path: insideHub, file: null };
    }
  }
  try {
    validateSlug(target);
  } catch {
    if (looksLikeZip) throw notFound(`Archive file not found: ${target}`);
    throw badRequest(`Invalid archive target ${JSON.stringify(target)}.`);
  }
  const { archives, warnings } = listArchives(hubDir);
  const matches = archives
    .filter((archive) => archive.slug === target)
    .sort((a, b) => {
      const byDate = Date.parse(b.archivedAt) - Date.parse(a.archivedAt);
      return byDate || b.file.localeCompare(a.file);
    });
  if (matches.length === 0) {
    const corrupt = warnings.filter((warning) => path.basename(warning.file).startsWith(`${target}.zip`) || path.basename(warning.file).startsWith(`${target}-`));
    if (corrupt.length > 0) {
      throw badRequest(`Archive for "${target}" is corrupt: ${corrupt[0].message}`);
    }
    throw notFound(`No archive found for project "${target}".`);
  }
  return { path: matches[0].path, file: matches[0].file };
}

export function restoreArchive(
  hubDir,
  target,
  { force = false, now = new Date(), snapshot = snapshotHub } = {}
) {
  ensureHub(hubDir);
  const resolved = resolveArchiveTarget(hubDir, target);
  const { manifest, entries } = parseArchiveBuffer(fs.readFileSync(resolved.path), resolved.file || resolved.path);
  const slug = manifest.slug;
  const targetDir = path.join(hubDir, 'projects', slug);

  if (fs.existsSync(targetDir)) {
    if (force) {
      throw conflict(
        `Cannot restore with --force yet: project "${slug}" is active. Archive or remove it first.`
      );
    }
    throw conflict(
      `Project "${slug}" already exists in the hub. Archive or remove it before restoring.`,
      'PROJECT_EXISTS'
    );
  }

  const snapshotResult = snapshot(hubDir, `pre-restore ${slug}`, { now });
  const staging = fs.mkdtempSync(path.join(hubDir, '.restore-'));
  try {
    for (const file of manifest.files) {
      const dest = path.resolve(staging, ...file.split('/'));
      if (!isInside(staging, dest)) throw badRequest(`Unsafe path in archive: ${file}`);
      writeFileAtomic(dest, Buffer.from(entries[file]));
    }
    for (const file of manifest.files) {
      const dest = path.join(staging, ...file.split('/'));
      if (!fs.existsSync(dest)) {
        throw httpError(500, `Restore verification failed: missing ${file}`);
      }
    }
    fs.mkdirSync(path.dirname(targetDir), { recursive: true });
    fs.renameSync(staging, targetDir);
  } catch (error) {
    removePath(staging, { recursive: true });
    throw error;
  }

  const restoredLinks = [];
  try {
    const links = readLinks(hubDir);
    let changed = false;
    for (const linkedPath of manifest.links || []) {
      let stat;
      try {
        stat = fs.statSync(linkedPath);
      } catch {
        continue;
      }
      if (!stat.isDirectory()) continue;
      const key = pathKey(linkedPath);
      const existingKey = Object.keys(links).find((existing) => pathKey(existing) === key);
      if (existingKey !== undefined && links[existingKey] !== slug) continue;
      if (existingKey !== undefined && links[existingKey] === slug) continue;
      links[linkedPath] = slug;
      restoredLinks.push(linkedPath);
      changed = true;
    }
    if (changed) writeLinks(hubDir, links);
  } catch {
    // Restoring a project must not fail because links.json is unreadable.
  }

  return {
    slug,
    dir: targetDir,
    archive: resolved.file,
    manifest,
    links: restoredLinks,
    snapshot: snapshotResult,
  };
}
