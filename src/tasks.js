import fs from 'node:fs';
import path from 'node:path';
import { badRequest, notFound } from './errors.js';
import { removePath, writeFileAtomic, writeJsonAtomic } from './hub.js';
import { projectDir, readProject } from './projects.js';

export const STATUSES = ['todo', 'doing', 'done', 'blocked'];
export const PRIORITIES = ['low', 'medium', 'high'];
export const TASK_ID_PATTERN = /^T-\d{4,}$/;

const TASK_FIELDS = ['id', 'title', 'description', 'status', 'priority', 'tags', 'createdAt', 'updatedAt'];
const ADDABLE_FIELDS = ['title', 'description', 'priority', 'tags'];
const EDITABLE_FIELDS = ['title', 'description', 'status', 'priority', 'tags'];
const MAX_TITLE = 200;
const MAX_DESCRIPTION = 20000;
const MAX_TAG = 32;

export function tasksDir(hubDir, slug) {
  return path.join(projectDir(hubDir, slug), 'tasks');
}

export function taskFilePath(hubDir, slug, id) {
  if (typeof id !== 'string' || !TASK_ID_PATTERN.test(id)) {
    throw badRequest(`Invalid task id ${JSON.stringify(id)} (expected e.g. T-0001).`);
  }
  return path.join(tasksDir(hubDir, slug), `${id}.json`);
}

export function cleanTitle(value) {
  if (typeof value !== 'string') throw badRequest('title must be a string.');
  const title = value.replace(/[\r\n]+/g, ' ').trim();
  if (!title) throw badRequest('title cannot be empty.');
  if (title.length > MAX_TITLE) throw badRequest(`title is too long (max ${MAX_TITLE} characters).`);
  return title;
}

export function cleanDescription(value) {
  if (typeof value !== 'string') throw badRequest('description must be a string.');
  const description = value.replace(/\r\n/g, '\n').trim();
  if (description.length > MAX_DESCRIPTION) {
    throw badRequest(`description is too long (max ${MAX_DESCRIPTION} characters).`);
  }
  return description;
}

export function validateStatus(value) {
  if (!STATUSES.includes(value)) {
    throw badRequest(`Invalid status ${JSON.stringify(value)}. Use one of: ${STATUSES.join(', ')}.`);
  }
  return value;
}

export function validatePriority(value) {
  if (!PRIORITIES.includes(value)) {
    throw badRequest(`Invalid priority ${JSON.stringify(value)}. Use one of: ${PRIORITIES.join(', ')}.`);
  }
  return value;
}

export function cleanTags(value) {
  if (!Array.isArray(value)) throw badRequest('tags must be an array of strings.');
  const tags = [];
  for (const raw of value) {
    if (typeof raw !== 'string') throw badRequest('tags must be strings.');
    const tag = raw.trim().toLowerCase().replace(/^#+/, '').trim();
    if (!tag) throw badRequest('tags cannot be empty.');
    if (tag.length > MAX_TAG) throw badRequest(`tag "${tag.slice(0, 12)}..." is too long (max ${MAX_TAG} characters).`);
    if (!tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function assertPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest(`${label} must be an object.`);
  }
}

function assertKnownKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      const hint = key === 'id' || key === 'createdAt' || key === 'updatedAt' ? ' (managed by taskvas)' : '';
      throw badRequest(`${label}: unknown field "${key}"${hint}.`);
    }
  }
}

export function validateTask(value, source = 'task') {
  assertPlainObject(value, source);
  assertKnownKeys(value, TASK_FIELDS, source);
  for (const field of TASK_FIELDS) {
    if (!(field in value)) throw badRequest(`${source}: missing field "${field}".`);
  }
  if (typeof value.id !== 'string' || !TASK_ID_PATTERN.test(value.id)) {
    throw badRequest(`${source}: invalid id ${JSON.stringify(value.id)}.`);
  }
  for (const field of ['createdAt', 'updatedAt']) {
    if (typeof value[field] !== 'string' || Number.isNaN(Date.parse(value[field]))) {
      throw badRequest(`${source}: "${field}" must be an ISO date string.`);
    }
  }
  try {
    return {
      id: value.id,
      title: cleanTitle(value.title),
      description: cleanDescription(value.description),
      status: validateStatus(value.status),
      priority: validatePriority(value.priority),
      tags: cleanTags(value.tags),
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    };
  } catch (error) {
    const wrapped = badRequest(`${source}: ${error.message}`);
    if (Number.isInteger(error.status)) wrapped.status = error.status;
    throw wrapped;
  }
}

function readTaskFile(file, expectedId, missingMessage = `Task ${expectedId} not found.`) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') throw notFound(missingMessage);
    throw error;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const corrupt = new Error(`Invalid JSON: ${error.message}.`);
    corrupt.status = 500;
    throw corrupt;
  }
  let task;
  try {
    task = validateTask(data, expectedId);
  } catch (error) {
    error.status = 500;
    throw error;
  }
  if (task.id !== expectedId) {
    const mismatch = new Error(`id "${task.id}" does not match the file name.`);
    mismatch.status = 500;
    throw mismatch;
  }
  return task;
}

function taskCounterFile(hubDir, slug) {
  return path.join(tasksDir(hubDir, slug), '.next-id');
}

function readTaskCounter(hubDir, slug) {
  let text;
  try {
    text = fs.readFileSync(taskCounterFile(hubDir, slug), 'utf8').trim();
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
  if (!/^\d+$/.test(text)) return 0;
  return Number(text);
}

function maxPrototypeTaskNumber(hubDir, slug) {
  const root = path.join(projectDir(hubDir, slug), 'prototypes');
  let entries;
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }
  let max = 0;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const match = /^T-(\d+)$/.exec(entry.name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max;
}

function writeTaskCounter(hubDir, slug, nextNumber) {
  writeFileAtomic(taskCounterFile(hubDir, slug), `${nextNumber}\n`);
}

export function nextTaskId(hubDir, slug) {
  readProject(hubDir, slug);
  let entries = [];
  try {
    entries = fs.readdirSync(tasksDir(hubDir, slug));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  let max = Math.max(0, readTaskCounter(hubDir, slug) - 1);
  for (const name of entries) {
    const match = /^T-(\d{4,})\.json$/.exec(name);
    if (match) max = Math.max(max, Number(match[1]));
  }
  max = Math.max(max, maxPrototypeTaskNumber(hubDir, slug));
  return `T-${String(max + 1).padStart(4, '0')}`;
}

export function listTasks(hubDir, slug, { status } = {}) {
  readProject(hubDir, slug);
  if (status !== undefined) validateStatus(status);

  const dir = tasksDir(hubDir, slug);
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return { tasks: [], warnings: [] };
    throw error;
  }

  const tasks = [];
  const warnings = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const expectedId = entry.name.slice(0, -'.json'.length);
    if (!TASK_ID_PATTERN.test(expectedId)) {
      warnings.push({ file: entry.name, message: 'unexpected task file name (expected T-0001.json).' });
      continue;
    }
    try {
      const task = readTaskFile(path.join(dir, entry.name), expectedId);
      if (status === undefined || task.status === status) tasks.push(task);
    } catch (error) {
      warnings.push({ file: entry.name, message: error.message });
    }
  }
  tasks.sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2)));
  return { tasks, warnings };
}

export function getTask(hubDir, slug, id) {
  readProject(hubDir, slug);
  const file = taskFilePath(hubDir, slug, id);
  return readTaskFile(file, id, `Task ${id} not found in project "${slug}".`);
}

export function addTask(hubDir, slug, input = {}, { now = new Date() } = {}) {
  readProject(hubDir, slug);
  assertPlainObject(input, 'task input');
  assertKnownKeys(input, ADDABLE_FIELDS, 'task input');
  if (input.title === undefined) throw badRequest('title is required.');

  const id = nextTaskId(hubDir, slug);
  const timestamp = now.toISOString();
  const task = validateTask({
    id,
    title: input.title,
    description: input.description === undefined ? '' : input.description,
    status: 'todo',
    priority: input.priority === undefined ? 'medium' : input.priority,
    tags: input.tags === undefined ? [] : input.tags,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  const nextNumber = Number(id.slice(2)) + 1;
  writeTaskCounter(hubDir, slug, nextNumber);
  writeJsonAtomic(taskFilePath(hubDir, slug, id), task);
  return task;
}

export function updateTask(hubDir, slug, id, patch = {}, { now = new Date() } = {}) {
  assertPlainObject(patch, 'task patch');
  assertKnownKeys(patch, EDITABLE_FIELDS, 'task patch');
  const fields = Object.keys(patch);
  if (fields.length === 0) throw badRequest('No fields to update.');

  const current = getTask(hubDir, slug, id);
  const next = { ...current };
  for (const field of fields) next[field] = patch[field];
  next.updatedAt = now.toISOString();
  const task = validateTask(next, id);
  writeJsonAtomic(taskFilePath(hubDir, slug, id), task);
  return task;
}

export function removeTask(hubDir, slug, id) {
  const task = getTask(hubDir, slug, id);
  removePath(taskFilePath(hubDir, slug, id));
  return task;
}
