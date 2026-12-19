import fs from 'node:fs';
import path from 'node:path';
import { badRequest, notFound } from './errors.js';
import {
  SLUG_PATTERN,
  ensureHub,
  findLinkedProject,
  pathKey,
  readLinks,
  validateSlug,
  writeFileAtomic,
  writeLinks,
} from './hub.js';

export function projectDir(hubDir, slug) {
  validateSlug(slug);
  return path.join(hubDir, 'projects', slug);
}

export function parseProjectFile(text) {
  const normalized = String(text).replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!match) return { meta: {}, body: normalized.trim() };

  const meta = {};
  for (const line of match[1].split('\n')) {
    const separator = line.indexOf(':');
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    if (key) meta[key] = value;
  }
  return { meta, body: normalized.slice(match[0].length).trim() };
}

export function renderProjectFile({ name, slug, created, description = '' }) {
  const body = description.trim();
  return [
    '---',
    `name: ${name}`,
    `slug: ${slug}`,
    `created: ${created}`,
    '---',
    '',
    ...(body ? [body, ''] : []),
  ].join('\n');
}

export function readProject(hubDir, slug) {
  const dir = projectDir(hubDir, slug);
  const file = path.join(dir, 'project.md');
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw notFound(`Project "${slug}" not found in hub ${hubDir}`);
    }
    throw error;
  }
  const { meta, body } = parseProjectFile(text);
  return { slug, dir, name: meta.name || slug, meta, body };
}

export function listProjects(hubDir) {
  const root = path.join(hubDir, 'projects');
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const projects = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !SLUG_PATTERN.test(entry.name)) continue;
    try {
      const project = readProject(hubDir, entry.name);
      projects.push({
        slug: project.slug,
        name: project.name,
        description: project.body,
        createdAt: project.meta.created || null,
      });
    } catch {
      // Unreadable projects are skipped here; `taskvas doctor` reports them.
    }
  }
  return projects.sort((a, b) => a.slug.localeCompare(b.slug));
}

export function linkProject(hubDir, { slug, dir, name, description = '', now = new Date() } = {}) {
  validateSlug(slug);
  if (!dir) throw new Error('A target directory is required.');
  const target = path.resolve(dir);
  ensureHub(hubDir);

  const dirInHub = path.join(hubDir, 'projects', slug);
  const projectFile = path.join(dirInHub, 'project.md');
  let created = false;
  if (!fs.existsSync(projectFile)) {
    fs.mkdirSync(path.join(dirInHub, 'tasks'), { recursive: true });
    fs.mkdirSync(path.join(dirInHub, 'prototypes'), { recursive: true });
    const cleanName = String(name || slug).replace(/[\r\n]+/g, ' ').trim() || slug;
    writeFileAtomic(
      projectFile,
      renderProjectFile({
        name: cleanName,
        slug,
        created: now.toISOString(),
        description,
      })
    );
    created = true;
  }

  const links = readLinks(hubDir);
  const targetKey = pathKey(target);
  for (const existing of Object.keys(links)) {
    if (pathKey(existing) === targetKey) delete links[existing];
  }
  links[target] = slug;
  writeLinks(hubDir, links);
  return { slug, dir: target, projectDir: dirInHub, created };
}

export function resolveProjectSlug(hubDir, cwd) {
  const slug = findLinkedProject(readLinks(hubDir), cwd);
  if (!slug) {
    throw new Error(
      `No project is linked to ${path.resolve(cwd)}. Run "taskvas project link <slug> ." first.`
    );
  }
  return slug;
}

export function resolveCurrentProject(hubDir, cwd) {
  return readProject(hubDir, resolveProjectSlug(hubDir, cwd));
}
