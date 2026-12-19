import fs from 'node:fs';
import path from 'node:path';
import { FRAME_NAMES } from '../web/frame-presets.js';
import { badRequest } from './errors.js';
import { readJson } from './hub.js';
import { projectDir } from './projects.js';
import { TASK_ID_PATTERN } from './tasks.js';

export const CANVAS_VERSION = 1;
export const FRAME_PRESETS = FRAME_NAMES;

export function prototypesDir(hubDir, slug) {
  return path.join(projectDir(hubDir, slug), 'prototypes');
}

export function prototypeDir(hubDir, slug, prototypeId) {
  if (typeof prototypeId !== 'string') throw badRequest('Invalid prototype id.');
  const parts = prototypeId.split('/');
  if (parts.length !== 2 || !TASK_ID_PATTERN.test(parts[0]) || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(parts[1])) {
    throw badRequest(`Invalid prototype id ${JSON.stringify(prototypeId)}.`);
  }
  const dir = path.resolve(prototypesDir(hubDir, slug), parts[0], parts[1]);
  const root = path.resolve(prototypesDir(hubDir, slug));
  if (!dir.startsWith(root + path.sep)) throw badRequest(`Invalid prototype id ${JSON.stringify(prototypeId)}.`);
  return dir;
}

export function listPrototypes(hubDir, slug) {
  const root = prototypesDir(hubDir, slug);
  let taskEntries;
  try {
    taskEntries = fs.readdirSync(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { prototypes: [], warnings: [] };
    throw error;
  }

  const prototypes = [];
  const warnings = [];
  const sorted = [...taskEntries].sort((a, b) => a.name.localeCompare(b.name));
  for (const taskEntry of sorted) {
    if (!taskEntry.isDirectory() || taskEntry.name.startsWith('.')) continue;
    if (!TASK_ID_PATTERN.test(taskEntry.name)) continue;
    const taskDir = path.join(root, taskEntry.name);
    let protoEntries;
    try {
      protoEntries = fs.readdirSync(taskDir, { withFileTypes: true });
    } catch {
      continue;
    }
    const ordered = [...protoEntries].sort((a, b) => a.name.localeCompare(b.name));
    for (const protoEntry of ordered) {
      if (!protoEntry.isDirectory() || protoEntry.name.startsWith('.')) continue;
      const dir = path.join(taskDir, protoEntry.name);
      const indexPath = path.join(dir, 'index.html');
      if (!fs.existsSync(indexPath)) {
        warnings.push({
          file: `prototypes/${taskEntry.name}/${protoEntry.name}/index.html`,
          message: 'Prototype folder is missing index.html.',
        });
        continue;
      }
      const hasMobile = fs.existsSync(path.join(dir, 'mobile.html'));
      prototypes.push({
        id: `${taskEntry.name}/${protoEntry.name}`,
        taskId: taskEntry.name,
        slug: protoEntry.name,
        dir: `${taskEntry.name}/${protoEntry.name}`,
        hasMobile,
        mobileSource: hasMobile ? 'mobile.html' : 'index.html',
      });
    }
  }
  return { prototypes, warnings };
}

export function canvasFilePath(hubDir, slug) {
  return path.join(projectDir(hubDir, slug), 'canvas.json');
}

export function defaultCanvas() {
  return { version: CANVAS_VERSION, prototypes: {} };
}

function assertPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest(`${label} must be an object.`);
  }
}

export function validateCanvas(value, source = 'canvas.json') {
  assertPlainObject(value, source);
  for (const key of Object.keys(value)) {
    if (key !== 'version' && key !== 'prototypes') {
      throw badRequest(`${source}: unknown field "${key}".`);
    }
  }
  if (value.version !== CANVAS_VERSION) {
    throw badRequest(`${source}: unsupported version ${JSON.stringify(value.version)}.`);
  }
  assertPlainObject(value.prototypes, `${source}: "prototypes"`);
  const cleanPrototypes = {};
  for (const [prototypeId, entry] of Object.entries(value.prototypes)) {
    if (!prototypeId || prototypeId.length > 200) {
      throw badRequest(`${source}: invalid prototype id ${JSON.stringify(prototypeId)}.`);
    }
    const parts = prototypeId.split('/');
    if (parts.length !== 2 || !TASK_ID_PATTERN.test(parts[0]) || !parts[1]) {
      throw badRequest(`${source}: invalid prototype id ${JSON.stringify(prototypeId)}.`);
    }
    assertPlainObject(entry, `${source}: prototypes["${prototypeId}"]`);
    for (const key of Object.keys(entry)) {
      if (key !== 'frames') {
        throw badRequest(`${source}: prototypes["${prototypeId}"]: unknown field "${key}".`);
      }
    }
    assertPlainObject(entry.frames, `${source}: prototypes["${prototypeId}"].frames`);
    const frames = {};
    for (const [frameName, position] of Object.entries(entry.frames)) {
      if (!FRAME_PRESETS.includes(frameName)) {
        throw badRequest(`${source}: unknown frame "${frameName}" for prototype "${prototypeId}".`);
      }
      assertPlainObject(position, `${source}: frame "${frameName}"`);
      for (const key of Object.keys(position)) {
        if (key !== 'x' && key !== 'y') {
          throw badRequest(`${source}: frame "${frameName}": unknown field "${key}".`);
        }
      }
      if (typeof position.x !== 'number' || !Number.isFinite(position.x)) {
        throw badRequest(`${source}: frame "${frameName}".x must be a finite number.`);
      }
      if (typeof position.y !== 'number' || !Number.isFinite(position.y)) {
        throw badRequest(`${source}: frame "${frameName}".y must be a finite number.`);
      }
      frames[frameName] = { x: position.x, y: position.y };
    }
    cleanPrototypes[prototypeId] = { frames };
  }
  return { version: CANVAS_VERSION, prototypes: cleanPrototypes };
}

export function loadCanvas(hubDir, slug) {
  const file = canvasFilePath(hubDir, slug);
  if (!fs.existsSync(file)) return { canvas: defaultCanvas(), warnings: [] };
  try {
    const raw = readJson(file);
    return { canvas: validateCanvas(raw), warnings: [] };
  } catch (error) {
    return {
      canvas: defaultCanvas(),
      warnings: [{ file: 'canvas.json', message: error.message.replace(/^Invalid JSON in .*?: /, 'Invalid JSON: ') }],
    };
  }
}
