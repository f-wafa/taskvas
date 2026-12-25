import fs from 'node:fs';
import path from 'node:path';
import { SLUG_PATTERN, readLinks } from './hub.js';
import { readProject } from './projects.js';
import { TASK_ID_PATTERN, listTasks, tasksDir } from './tasks.js';
import { loadComments } from './comments.js';
import { listArchives } from './archive.js';

function readDirSafe(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function checkPrototypes(slug, validTaskIds, projectsRoot, issues) {
  const projectPath = path.join(projectsRoot, slug);
  const protoRoot = path.join(projectPath, 'prototypes');
  for (const entry of readDirSafe(protoRoot)) {
    if (entry.name.startsWith('.')) continue;
    const relTask = `prototypes/${entry.name}`;
    if (!entry.isDirectory()) {
      issues.push({
        code: 'orphan-prototype',
        message: `Project "${slug}": unexpected file "${relTask}" (expected prototypes/<taskId>/<prototype>/index.html).`,
      });
      continue;
    }
    if (!TASK_ID_PATTERN.test(entry.name)) {
      issues.push({
        code: 'orphan-prototype',
        message: `Project "${slug}": orphan prototype folder "${relTask}" (invalid task id).`,
      });
      continue;
    }
    const taskDir = path.join(protoRoot, entry.name);
    const children = readDirSafe(taskDir).filter((child) => !child.name.startsWith('.'));
    if (children.length === 0) {
      issues.push({
        code: 'orphan-prototype',
        message: `Project "${slug}": orphan prototype folder "${relTask}" (no prototypes inside).`,
      });
      continue;
    }
    if (!validTaskIds.has(entry.name)) {
      issues.push({
        code: 'orphan-prototype',
        message: `Project "${slug}": orphan prototype folder "${relTask}" (task ${entry.name} does not exist).`,
      });
    }
    for (const child of children) {
      const rel = `${relTask}/${child.name}`;
      if (!child.isDirectory()) {
        issues.push({
          code: 'orphan-prototype',
          message: `Project "${slug}": unexpected file "${rel}" (expected a prototype folder).`,
        });
        continue;
      }
      const indexPath = path.join(taskDir, child.name, 'index.html');
      if (!fs.existsSync(indexPath)) {
        issues.push({
          code: 'prototype-missing-index',
          message: `Project "${slug}": prototype "${rel}" is missing index.html.`,
        });
      }
    }
  }
}

export function doctorHub(hubDir) {
  const issues = [];
  const projectsRoot = path.join(hubDir, 'projects');

  let links = {};
  try {
    links = readLinks(hubDir);
  } catch (error) {
    issues.push({ code: 'links-invalid', message: error.message });
  }

  for (const [linkedPath, slug] of Object.entries(links)) {
    if (typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
      issues.push({
        code: 'broken-link',
        message: `Link ${linkedPath} has an invalid project slug ${JSON.stringify(slug)}.`,
      });
      continue;
    }
    try {
      readProject(hubDir, slug);
    } catch (error) {
      issues.push({
        code: 'broken-link',
        message: `Link ${linkedPath} points to missing project "${slug}" (${error.message}).`,
      });
    }
  }

  for (const entry of readDirSafe(projectsRoot)) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const slug = entry.name;
    if (!SLUG_PATTERN.test(slug)) {
      issues.push({
        code: 'invalid-project',
        message: `Unexpected project folder "${slug}" (invalid slug).`,
      });
      continue;
    }

    let taskReport = { tasks: [], warnings: [] };
    try {
      readProject(hubDir, slug);
      taskReport = listTasks(hubDir, slug);
    } catch (error) {
      issues.push({
        code: 'invalid-project',
        message: `Project "${slug}" is unreadable: ${error.message}`,
      });
      continue;
    }

    for (const warning of taskReport.warnings) {
      issues.push({
        code: 'invalid-task',
        message: `Project "${slug}": tasks/${warning.file}: ${warning.message}`,
      });
    }

    const { warnings: commentWarnings } = loadComments(hubDir, slug);
    for (const warning of commentWarnings) {
      issues.push({
        code: 'invalid-comments',
        file: 'comments.json',
        message: `Project "${slug}": ${warning.message}`,
      });
    }

    const validTaskIds = new Set();
    for (const name of readDirSafe(tasksDir(hubDir, slug))) {
      if (!name.isFile()) continue;
      const match = /^(T-\d{4,})\.json$/.exec(name.name);
      if (match) validTaskIds.add(match[1]);
    }

    checkPrototypes(slug, validTaskIds, projectsRoot, issues);
  }

  const { warnings } = listArchives(hubDir);
  for (const warning of warnings) {
    if (/missing archive\.json/i.test(warning.message)) {
      issues.push({
        code: 'archive-missing-manifest',
        message: `Archive "${warning.file}" is missing its archive.json manifest.`,
      });
    } else {
      issues.push({
        code: 'archive-corrupt',
        message: `Archive "${warning.file}" is corrupt: ${warning.message}`,
      });
    }
  }

  return { hubDir, ok: issues.length === 0, issues };
}
