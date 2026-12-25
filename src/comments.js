import fs from 'node:fs';
import path from 'node:path';
import { FRAME_NAMES } from '../web/frame-presets.js';
import { badRequest, notFound } from './errors.js';
import { readJson, writeJsonAtomic } from './hub.js';
import { projectDir, readProject } from './projects.js';
import { TASK_ID_PATTERN } from './tasks.js';

export const COMMENTS_VERSION = 1;
export const COMMENT_ID_PATTERN = /^C-\d{4,}$/;
export const COMMENT_STATUSES = ['open', 'resolved'];
export const COMMENT_AUTHORS = ['human', 'agent'];
export const MAX_COMMENT_BODY = 2000;

const PROTOTYPE_SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const COMMENT_FIELDS = [
  'id',
  'prototypeId',
  'frame',
  'anchor',
  'body',
  'author',
  'status',
  'createdAt',
  'updatedAt',
  'replies',
];
const REPLY_FIELDS = ['id', 'author', 'body', 'createdAt'];
const ADD_FIELDS = ['prototypeId', 'frame', 'anchor', 'body', 'author'];
const PATCH_FIELDS = ['status', 'body', 'reply'];

export function commentsFilePath(hubDir, slug) {
  return path.join(projectDir(hubDir, slug), 'comments.json');
}

export function defaultComments() {
  return { version: COMMENTS_VERSION, nextId: 1, comments: [] };
}

function assertPlainObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest(`${label} must be an object.`);
  }
}

function assertKnownKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw badRequest(`${label}: unknown field "${key}".`);
  }
}

function assertTimestamp(value, label) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw badRequest(`${label} must be an ISO date string.`);
  }
  return value;
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

export function validatePrototypeReference(value, source = 'prototypeId') {
  if (typeof value !== 'string') throw badRequest(`${source} must be a string.`);
  const parts = value.split('/');
  if (
    parts.length !== 2 ||
    !TASK_ID_PATTERN.test(parts[0]) ||
    !PROTOTYPE_SLUG_PATTERN.test(parts[1])
  ) {
    throw badRequest(`Invalid ${source} ${JSON.stringify(value)} (expected <taskId>/<prototype>).`);
  }
  return value;
}

export function validateFrame(value) {
  if (!FRAME_NAMES.includes(value)) {
    throw badRequest(`Invalid frame ${JSON.stringify(value)}. Use one of: ${FRAME_NAMES.join(', ')}.`);
  }
  return value;
}

export function validateCommentStatus(value) {
  if (!COMMENT_STATUSES.includes(value)) {
    throw badRequest(`Invalid status ${JSON.stringify(value)}. Use one of: ${COMMENT_STATUSES.join(', ')}.`);
  }
  return value;
}

export function validateAuthor(value, source = 'author') {
  if (!COMMENT_AUTHORS.includes(value)) {
    throw badRequest(`Invalid ${source} ${JSON.stringify(value)}. Use one of: ${COMMENT_AUTHORS.join(', ')}.`);
  }
  return value;
}

export function cleanCommentBody(value, source = 'body') {
  if (typeof value !== 'string') throw badRequest(`${source} must be a string.`);
  const body = value.trim();
  if (!body) throw badRequest(`${source} cannot be empty.`);
  if (body.length > MAX_COMMENT_BODY) {
    throw badRequest(`${source} is too long (max ${MAX_COMMENT_BODY} characters).`);
  }
  return body;
}

export function cleanAnchor(value, source = 'anchor') {
  assertPlainObject(value, source);
  for (const key of Object.keys(value)) {
    if (key !== 'x' && key !== 'y') throw badRequest(`${source}: unknown field "${key}".`);
  }
  for (const axis of ['x', 'y']) {
    if (typeof value[axis] !== 'number' || !Number.isFinite(value[axis])) {
      throw badRequest(`${source}.${axis} must be a finite number.`);
    }
  }
  return { x: clamp01(value.x), y: clamp01(value.y) };
}

function validateReply(value, commentId, source) {
  assertPlainObject(value, source);
  assertKnownKeys(value, REPLY_FIELDS, source);
  for (const field of REPLY_FIELDS) {
    if (!(field in value)) throw badRequest(`${source}: missing field "${field}".`);
  }
  if (typeof value.id !== 'string') throw badRequest(`${source}: invalid reply id ${JSON.stringify(value.id)}.`);
  const prefix = `${commentId}-R`;
  if (!value.id.startsWith(prefix) || !/^\d+$/.test(value.id.slice(prefix.length))) {
    throw badRequest(`${source}: invalid reply id ${JSON.stringify(value.id)} (expected ${prefix}<n>).`);
  }
  return {
    id: value.id,
    author: validateAuthor(value.author, `${source}.author`),
    body: cleanCommentBody(value.body, `${source}.body`),
    createdAt: assertTimestamp(value.createdAt, `${source}.createdAt`),
  };
}

export function validateComment(value, source = 'comment') {
  assertPlainObject(value, source);
  assertKnownKeys(value, COMMENT_FIELDS, source);
  for (const field of COMMENT_FIELDS) {
    if (!(field in value)) throw badRequest(`${source}: missing field "${field}".`);
  }
  if (typeof value.id !== 'string' || !COMMENT_ID_PATTERN.test(value.id)) {
    throw badRequest(`${source}: invalid id ${JSON.stringify(value.id)} (expected e.g. C-0001).`);
  }
  if (!Array.isArray(value.replies)) throw badRequest(`${source}: "replies" must be an array.`);
  const replyIds = new Set();
  const replies = value.replies.map((reply, index) => {
    const clean = validateReply(reply, value.id, `${source}: replies[${index}]`);
    if (replyIds.has(clean.id)) throw badRequest(`${source}: duplicate reply id ${clean.id}.`);
    replyIds.add(clean.id);
    return clean;
  });
  try {
    return {
      id: value.id,
      prototypeId: validatePrototypeReference(value.prototypeId),
      frame: validateFrame(value.frame),
      anchor: cleanAnchor(value.anchor),
      body: cleanCommentBody(value.body),
      author: validateAuthor(value.author),
      status: validateCommentStatus(value.status),
      createdAt: assertTimestamp(value.createdAt, 'createdAt'),
      updatedAt: assertTimestamp(value.updatedAt, 'updatedAt'),
      replies,
    };
  } catch (error) {
    const wrapped = badRequest(`${source}: ${error.message}`);
    throw wrapped;
  }
}

export function validateCommentsFile(value, source = 'comments.json') {
  assertPlainObject(value, source);
  for (const key of Object.keys(value)) {
    if (key !== 'version' && key !== 'nextId' && key !== 'comments') {
      throw badRequest(`${source}: unknown field "${key}".`);
    }
  }
  if (value.version !== COMMENTS_VERSION) {
    throw badRequest(`${source}: unsupported version ${JSON.stringify(value.version)}.`);
  }
  if (!Number.isInteger(value.nextId) || value.nextId < 1) {
    throw badRequest(`${source}: nextId must be a positive integer.`);
  }
  if (!Array.isArray(value.comments)) throw badRequest(`${source}: "comments" must be an array.`);
  const seen = new Set();
  let maxId = 0;
  const comments = [];
  for (let index = 0; index < value.comments.length; index += 1) {
    const comment = validateComment(value.comments[index], `${source}: comments[${index}]`);
    if (seen.has(comment.id)) throw badRequest(`${source}: duplicate comment id ${comment.id}.`);
    seen.add(comment.id);
    maxId = Math.max(maxId, Number(comment.id.slice(2)));
    comments.push(comment);
  }
  if (value.nextId <= maxId) {
    throw badRequest(`${source}: nextId ${value.nextId} must be greater than existing comment ids.`);
  }
  comments.sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2)));
  return { version: COMMENTS_VERSION, nextId: value.nextId, comments };
}

function cleanMessage(error) {
  return String(error && error.message ? error.message : error)
    .replace(/^Invalid JSON in .*?:\s*/, 'Invalid JSON: ')
    .replace(/^comments\.json:\s*/, '');
}

function corruptError(message) {
  const error = new Error(`Invalid comments.json: ${message}`);
  error.status = 500;
  return error;
}

function readCommentsDoc(hubDir, slug) {
  const file = commentsFilePath(hubDir, slug);
  if (!fs.existsSync(file)) return defaultComments();
  let raw;
  try {
    raw = readJson(file);
  } catch (error) {
    throw corruptError(cleanMessage(error));
  }
  try {
    return validateCommentsFile(raw, 'comments.json');
  } catch (error) {
    throw corruptError(cleanMessage(error));
  }
}

function writeCommentsDoc(hubDir, slug, doc) {
  const clean = validateCommentsFile(
    { version: COMMENTS_VERSION, nextId: doc.nextId, comments: doc.comments },
    'comments.json'
  );
  writeJsonAtomic(commentsFilePath(hubDir, slug), clean);
  return clean;
}

export function loadComments(hubDir, slug) {
  try {
    const doc = readCommentsDoc(hubDir, slug);
    return { comments: doc.comments, warnings: [] };
  } catch (error) {
    return {
      comments: [],
      warnings: [{ file: 'comments.json', message: error.message }],
    };
  }
}

export function listComments(hubDir, slug, { status, prototypeId } = {}) {
  readProject(hubDir, slug);
  if (status !== undefined) validateCommentStatus(status);
  if (prototypeId !== undefined) validatePrototypeReference(prototypeId);
  const { comments } = readCommentsDoc(hubDir, slug);
  return comments.filter(
    (comment) =>
      (status === undefined || comment.status === status) &&
      (prototypeId === undefined || comment.prototypeId === prototypeId)
  );
}

export function getComment(hubDir, slug, id) {
  readProject(hubDir, slug);
  if (typeof id !== 'string' || !COMMENT_ID_PATTERN.test(id)) {
    throw badRequest(`Invalid comment id ${JSON.stringify(id)} (expected e.g. C-0001).`);
  }
  const { comments } = readCommentsDoc(hubDir, slug);
  const comment = comments.find((entry) => entry.id === id);
  if (!comment) throw notFound(`Comment ${id} not found in project "${slug}".`);
  return comment;
}

export function addComment(hubDir, slug, input = {}, { now = new Date() } = {}) {
  readProject(hubDir, slug);
  assertPlainObject(input, 'comment input');
  assertKnownKeys(input, ADD_FIELDS, 'comment input');
  for (const field of ['prototypeId', 'frame', 'anchor', 'body']) {
    if (!(field in input)) throw badRequest(`${field} is required.`);
  }
  const prototypeId = validatePrototypeReference(input.prototypeId);
  const frame = validateFrame(input.frame);
  const anchor = cleanAnchor(input.anchor);
  const body = cleanCommentBody(input.body);
  const author = input.author === undefined ? 'human' : validateAuthor(input.author);

  const doc = readCommentsDoc(hubDir, slug);
  const id = `C-${String(doc.nextId).padStart(4, '0')}`;
  const timestamp = now.toISOString();
  const comment = validateComment(
    {
      id,
      prototypeId,
      frame,
      anchor,
      body,
      author,
      status: 'open',
      createdAt: timestamp,
      updatedAt: timestamp,
      replies: [],
    },
    id
  );
  const nextDoc = writeCommentsDoc(hubDir, slug, {
    nextId: doc.nextId + 1,
    comments: [...doc.comments, comment],
  });
  return nextDoc.comments.find((entry) => entry.id === id);
}

export function updateComment(hubDir, slug, id, patch = {}, { now = new Date() } = {}) {
  readProject(hubDir, slug);
  if (typeof id !== 'string' || !COMMENT_ID_PATTERN.test(id)) {
    throw badRequest(`Invalid comment id ${JSON.stringify(id)} (expected e.g. C-0001).`);
  }
  assertPlainObject(patch, 'comment patch');
  assertKnownKeys(patch, PATCH_FIELDS, 'comment patch');
  if (Object.keys(patch).length === 0) throw badRequest('No fields to update.');

  const doc = readCommentsDoc(hubDir, slug);
  const index = doc.comments.findIndex((comment) => comment.id === id);
  if (index === -1) throw notFound(`Comment ${id} not found in project "${slug}".`);

  const current = doc.comments[index];
  const next = {
    ...current,
    anchor: { ...current.anchor },
    replies: current.replies.map((reply) => ({ ...reply })),
  };
  const timestamp = now.toISOString();

  if ('status' in patch) next.status = validateCommentStatus(patch.status);
  if ('body' in patch) next.body = cleanCommentBody(patch.body);
  if ('reply' in patch) {
    assertPlainObject(patch.reply, 'reply');
    assertKnownKeys(patch.reply, ['body', 'author'], 'reply');
    if (!('body' in patch.reply)) throw badRequest('reply.body is required.');
    const body = cleanCommentBody(patch.reply.body, 'reply.body');
    const author = patch.reply.author === undefined ? 'human' : validateAuthor(patch.reply.author, 'reply.author');
    let nextNumber = 1;
    for (const reply of next.replies) {
      const match = /-R(\d+)$/.exec(reply.id);
      if (match) nextNumber = Math.max(nextNumber, Number(match[1]) + 1);
    }
    next.replies.push({
      id: `${id}-R${nextNumber}`,
      author,
      body,
      createdAt: timestamp,
    });
  }
  next.updatedAt = timestamp;
  const validated = validateComment(next, id);
  const comments = doc.comments.map((entry, entryIndex) => (entryIndex === index ? validated : entry));
  const nextDoc = writeCommentsDoc(hubDir, slug, { nextId: doc.nextId, comments });
  return nextDoc.comments.find((entry) => entry.id === id);
}

export function removeComment(hubDir, slug, id) {
  readProject(hubDir, slug);
  if (typeof id !== 'string' || !COMMENT_ID_PATTERN.test(id)) {
    throw badRequest(`Invalid comment id ${JSON.stringify(id)} (expected e.g. C-0001).`);
  }
  const doc = readCommentsDoc(hubDir, slug);
  const index = doc.comments.findIndex((comment) => comment.id === id);
  if (index === -1) throw notFound(`Comment ${id} not found in project "${slug}".`);
  const [removed] = doc.comments.splice(index, 1);
  writeCommentsDoc(hubDir, slug, { nextId: doc.nextId, comments: doc.comments });
  return removed;
}
