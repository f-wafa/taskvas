import { FRAME_PRESETS } from './frame-presets.js';

export const MAX_COMMENT_BODY = 2000;

function toFinite(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function clampUnit(value) {
  const number = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(number)) return 0;
  return Math.min(1, Math.max(0, number));
}

export function normalizeAnchor(anchor) {
  const source = anchor && typeof anchor === 'object' ? anchor : {};
  return { x: clampUnit(source.x), y: clampUnit(source.y) };
}

export function anchorToWorld(frame, anchor) {
  const point = normalizeAnchor(anchor);
  const x = toFinite(frame && frame.x);
  const y = toFinite(frame && frame.y);
  const width = Math.max(0, toFinite(frame && frame.width));
  const height = Math.max(0, toFinite(frame && frame.height));
  return {
    x: x + point.x * width,
    y: y + point.y * height,
  };
}

export function worldToAnchor(frame, worldPoint) {
  const x = toFinite(frame && frame.x);
  const y = toFinite(frame && frame.y);
  const width = Math.max(0, toFinite(frame && frame.width));
  const height = Math.max(0, toFinite(frame && frame.height));
  const wx = toFinite(worldPoint && worldPoint.x);
  const wy = toFinite(worldPoint && worldPoint.y);
  return {
    x: width > 0 ? clampUnit((wx - x) / width) : 0,
    y: height > 0 ? clampUnit((wy - y) / height) : 0,
  };
}

export function frameLabelFor(frameName) {
  const preset = FRAME_PRESETS.find((entry) => entry.name === frameName);
  return preset ? preset.label : String(frameName || '');
}

function commentNumber(id) {
  const match = /^C-(\d+)$/.exec(String(id));
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

export function sortComments(comments = []) {
  return [...comments].sort(
    (a, b) => commentNumber(a && a.id) - commentNumber(b && b.id) || String(a && a.id).localeCompare(String(b && b.id))
  );
}

export function openCommentCount(comments = []) {
  return comments.reduce((count, comment) => count + (comment && comment.status === 'open' ? 1 : 0), 0);
}

export function validateCommentBody(value, label = 'Comment') {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return { ok: false, error: `${label} cannot be empty.` };
  if (text.length > MAX_COMMENT_BODY) {
    return { ok: false, error: `${label} is too long (max ${MAX_COMMENT_BODY} characters).` };
  }
  return { ok: true, value: text };
}

export function commentPinLabel(comment) {
  const id = comment && comment.id ? comment.id : 'C-0000';
  const body =
    comment && typeof comment.body === 'string' ? comment.body.replace(/\s+/g, ' ').trim() : '';
  const excerpt = body.length > 80 ? `${body.slice(0, 79)}…` : body;
  return `Komentar ${id}: ${excerpt}`;
}

export function formatCommentTime(iso, now = Date.now()) {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return '';
  const nowMs = typeof now === 'number' ? now : Date.parse(now);
  if (Number.isNaN(nowMs)) return String(iso).slice(0, 16).replace('T', ' ');
  const seconds = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return String(iso).slice(0, 10);
}

export function replaceComment(comments = [], updated) {
  if (!updated || !updated.id) return sortComments(comments);
  const exists = comments.some((comment) => comment && comment.id === updated.id);
  const next = exists
    ? comments.map((comment) => (comment && comment.id === updated.id ? updated : comment))
    : [...comments, updated];
  return sortComments(next);
}

export function removeComment(comments = [], id) {
  return sortComments(comments.filter((comment) => !comment || comment.id !== id));
}

export function extractCommentList(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.comments)) return payload.comments;
  return [];
}
