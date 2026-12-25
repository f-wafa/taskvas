import { FRAME_COUNT, FRAME_PRESETS } from './frame-presets.js';
import {
  MAX_COMMENT_BODY,
  anchorToWorld,
  commentPinLabel,
  extractCommentList,
  formatCommentTime,
  frameLabelFor,
  normalizeAnchor,
  openCommentCount,
  removeComment as removeCommentFromList,
  replaceComment,
  sortComments,
  validateCommentBody,
  worldToAnchor,
} from './comments.js';

export { FRAME_COUNT, FRAME_PRESETS };

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 1.2;
export const FIT_PADDING = 56;
export const PROTOTYPE_GAP = 240;
export const SAVE_DEBOUNCE_MS = 600;
export const GRID_BASE = 40;
export const GRID_MIN_PX = 16;
export const GRID_MAX_PX = 64;
export const GRID_MAJOR_EVERY = 5;

const FRAME_GAPS = { desktop: 160, tablet: 72, mobile: 0 };
const ROW_HEIGHT = 1024;

export function clampZoom(value) {
  if (!Number.isFinite(value)) return 1;
  const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
  return Math.round(clamped * 1000) / 1000;
}

export function formatZoom(zoom) {
  return `${Math.round(zoom * 100)}%`;
}

export function autoLayoutFrames(index = 0) {
  const y = index * (ROW_HEIGHT + PROTOTYPE_GAP);
  const frames = {};
  let x = 0;
  for (const preset of FRAME_PRESETS) {
    frames[preset.name] = { x, y };
    x += preset.width + FRAME_GAPS[preset.name];
  }
  return frames;
}

export function frameSource(prototype, frameName) {
  if (frameName === 'mobile' && prototype && prototype.hasMobile) return 'mobile.html';
  return 'index.html';
}

function prototypeParts(prototype) {
  const parts = String((prototype && prototype.id) || '').split('/');
  return {
    taskId: (prototype && prototype.taskId) || parts[0] || '',
    slug: (prototype && prototype.slug) || parts[1] || '',
  };
}

export function frameUrl(projectSlug, prototype, frameName) {
  const { taskId, slug } = prototypeParts(prototype);
  const source = frameSource(prototype, frameName);
  return `/p/${encodeURIComponent(projectSlug)}/prototypes/${encodeURIComponent(taskId)}/${encodeURIComponent(slug)}/${source}`;
}

export function resolveLayout(prototypes = [], canvas = null) {
  const saved =
    canvas && canvas.prototypes && typeof canvas.prototypes === 'object' ? canvas.prototypes : {};
  return prototypes.map((prototype, index) => {
    const auto = autoLayoutFrames(index);
    const savedFrames =
      saved[prototype.id] && saved[prototype.id].frames ? saved[prototype.id].frames : {};
    const frames = FRAME_PRESETS.map((preset) => {
      const position = savedFrames[preset.name];
      const useSaved =
        position && Number.isFinite(position.x) && Number.isFinite(position.y);
      const pos = useSaved ? { x: position.x, y: position.y } : auto[preset.name];
      return {
        name: preset.name,
        label: preset.label,
        width: preset.width,
        height: preset.height,
        x: pos.x,
        y: pos.y,
        source: frameSource(prototype, preset.name),
      };
    });
    return { ...prototype, frames };
  });
}

export function resetAllFramePositions(layouts = []) {
  let changed = false;
  const nextLayouts = layouts.map((prototype, index) => {
    const auto = autoLayoutFrames(index);
    const frames = (prototype.frames || []).map((frame) => {
      const original = auto[frame.name];
      if (!original) return frame;
      if (frame.x === original.x && frame.y === original.y) return frame;
      changed = true;
      return { ...frame, x: original.x, y: original.y };
    });
    return { ...prototype, frames };
  });
  return { layouts: nextLayouts, changed };
}

export function resetFramePosition(layouts = [], prototypeId, frameName) {
  const index = layouts.findIndex((prototype) => prototype && prototype.id === prototypeId);
  if (index < 0) return { layouts, changed: false };
  const original = autoLayoutFrames(index)[frameName];
  if (!original) return { layouts, changed: false };
  let changed = false;
  const prototype = layouts[index];
  const frames = (prototype.frames || []).map((frame) => {
    if (frame.name !== frameName) return frame;
    if (frame.x === original.x && frame.y === original.y) return frame;
    changed = true;
    return { ...frame, x: original.x, y: original.y };
  });
  if (!changed) return { layouts, changed: false };
  const nextLayouts = layouts.map((entry, i) =>
    i === index ? { ...prototype, frames } : entry
  );
  return { layouts: nextLayouts, changed: true };
}

export function layoutBounds(layouts = []) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const prototype of layouts) {
    for (const frame of prototype.frames || []) {
      minX = Math.min(minX, frame.x);
      minY = Math.min(minY, frame.y);
      maxX = Math.max(maxX, frame.x + frame.width);
      maxY = Math.max(maxY, frame.y + frame.height);
    }
  }
  if (!Number.isFinite(minX)) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function buildCanvasPayload(layouts = [], baseCanvas = null, prototypeId = null) {
  const prototypes = {};
  const base =
    baseCanvas && baseCanvas.prototypes && typeof baseCanvas.prototypes === 'object'
      ? baseCanvas.prototypes
      : {};
  const cloneFrames = (entry) => {
    if (!entry || typeof entry !== 'object' || !entry.frames || typeof entry.frames !== 'object') {
      return null;
    }
    const frames = {};
    for (const preset of FRAME_PRESETS) {
      const pos = entry.frames[preset.name];
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        frames[preset.name] = { x: pos.x, y: pos.y };
      }
    }
    return Object.keys(frames).length ? { frames } : null;
  };
  for (const [id, entry] of Object.entries(base)) {
    const clean = cloneFrames(entry);
    if (clean) prototypes[id] = clean;
  }
  for (const prototype of layouts) {
    if (!prototype || !prototype.id) continue;
    if (prototypeId !== null && prototype.id !== prototypeId) continue;
    const frames = {};
    for (const frame of prototype.frames || []) {
      if (!FRAME_PRESETS.some((preset) => preset.name === frame.name)) continue;
      if (!Number.isFinite(frame.x) || !Number.isFinite(frame.y)) continue;
      frames[frame.name] = { x: frame.x, y: frame.y };
    }
    if (Object.keys(frames).length) prototypes[prototype.id] = { frames };
  }
  return { version: 1, prototypes };
}

export function panBy(viewport, dx, dy) {
  return { ...viewport, x: viewport.x + dx, y: viewport.y + dy };
}

export function zoomAt(viewport, point, nextZoom) {
  const zoom = clampZoom(nextZoom);
  const worldX = (point.x - viewport.x) / viewport.zoom;
  const worldY = (point.y - viewport.y) / viewport.zoom;
  return {
    x: point.x - worldX * zoom,
    y: point.y - worldY * zoom,
    zoom,
  };
}

export function fitBounds(bounds, size, padding = FIT_PADDING) {
  const width = size && size.width ? size.width : 0;
  const height = size && size.height ? size.height : 0;
  if (!bounds || width <= 0 || height <= 0) return { x: 0, y: 0, zoom: 1 };
  const usableWidth = Math.max(40, width - padding * 2);
  const usableHeight = Math.max(40, height - padding * 2);
  const zoom = clampZoom(
    Math.min(usableWidth / bounds.width, usableHeight / bounds.height, 1)
  );
  return {
    x: (width - bounds.width * zoom) / 2 - bounds.x * zoom,
    y: (height - bounds.height * zoom) / 2 - bounds.y * zoom,
    zoom,
  };
}

export function centerViewport(size, zoom = 1) {
  const width = size && Number.isFinite(size.width) && size.width > 0 ? size.width : 0;
  const height = size && Number.isFinite(size.height) && size.height > 0 ? size.height : 0;
  return { x: width / 2, y: height / 2, zoom: clampZoom(zoom) };
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function wrap(value, size) {
  if (!Number.isFinite(size) || size <= 0) return 0;
  return round3(((value % size) + size) % size);
}

export function gridMetrics(viewport) {
  const zoom =
    viewport && Number.isFinite(viewport.zoom) && viewport.zoom > 0 ? viewport.zoom : 1;
  const x = viewport && Number.isFinite(viewport.x) ? viewport.x : 0;
  const y = viewport && Number.isFinite(viewport.y) ? viewport.y : 0;
  let cellWorld = GRID_BASE;
  let guard = 0;
  while (cellWorld * zoom < GRID_MIN_PX && guard < 60) {
    cellWorld *= 2;
    guard += 1;
  }
  while (cellWorld * zoom >= GRID_MAX_PX && guard < 120) {
    cellWorld /= 2;
    guard += 1;
  }
  const cell = round3(cellWorld * zoom);
  const major = round3(cell * GRID_MAJOR_EVERY);
  return {
    cellWorld,
    cell,
    major,
    offsetX: wrap(x, cell),
    offsetY: wrap(y, cell),
    majorOffsetX: wrap(x, major),
    majorOffsetY: wrap(y, major),
  };
}

function buildLabel(prototype, frame, frameEl, slug, handlers) {
  const label = document.createElement('div');
  label.className = 'canvas-frame-label';
  label.dataset.prototype = prototype.id;
  label.dataset.frame = frame.name;
  label.tabIndex = 0;
  label.setAttribute('role', 'group');
  label.title = `${prototype.id} — ${frame.label} (${frame.source}). Drag to move, or use arrow keys.`;
  label.setAttribute(
    'aria-label',
    `${prototype.id} ${frame.label} frame, ${frame.source}. Drag or use arrow keys to move.`
  );

  const idSpan = document.createElement('span');
  idSpan.className = 'frame-label-id';
  idSpan.textContent = prototype.id;
  const viewSpan = document.createElement('span');
  viewSpan.className = 'frame-label-view';
  viewSpan.textContent = frame.label;
  const sourceSpan = document.createElement('span');
  sourceSpan.className = `frame-label-src${frame.source === 'mobile.html' ? ' is-mobile-source' : ''}`;
  sourceSpan.textContent = frame.source;

  const key = `${prototype.id}/${frame.name}`;
  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'frame-menu-btn';
  menuBtn.textContent = '⋯';
  menuBtn.setAttribute('aria-haspopup', 'true');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', `Frame actions for ${prototype.id} ${frame.label}`);
  menuBtn.title = 'Frame actions';

  const menu = document.createElement('div');
  menu.className = 'canvas-frame-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', `Frame actions for ${prototype.id} ${frame.label}`);

  const interactItem = document.createElement('button');
  interactItem.type = 'button';
  interactItem.className = 'frame-menu-item frame-interact-item';
  interactItem.textContent = 'Interact';
  interactItem.dataset.action = 'interact';

  const reloadItem = document.createElement('button');
  reloadItem.type = 'button';
  reloadItem.className = 'frame-menu-item frame-reload-item';
  reloadItem.textContent = 'Reload frame';
  reloadItem.dataset.action = 'reload';

  const openItem = document.createElement('a');
  openItem.className = 'frame-menu-item frame-open-item';
  openItem.href = frameUrl(slug, prototype, frame.name);
  openItem.target = '_blank';
  openItem.rel = 'noopener noreferrer';
  openItem.draggable = false;
  openItem.textContent = 'Open in new tab';
  openItem.dataset.action = 'open';

  const separator = document.createElement('div');
  separator.className = 'frame-menu-sep';
  separator.setAttribute('role', 'presentation');

  const resetItem = document.createElement('button');
  resetItem.type = 'button';
  resetItem.className = 'frame-menu-item frame-reset-item';
  resetItem.textContent = 'Reset position';
  resetItem.dataset.action = 'reset';
  resetItem.title = 'Move this frame back to its original layout position';

  menu.append(interactItem, reloadItem, openItem, separator, resetItem);

  interactItem.addEventListener('click', () => {
    handlers.closeMenu({ focusTrigger: true });
    handlers.toggleInteract(prototype.id, frame.name);
  });
  reloadItem.addEventListener('click', () => {
    handlers.closeMenu({ focusTrigger: true });
    handlers.reloadFrame(prototype.id, frame.name);
  });
  openItem.addEventListener('click', () => {
    handlers.closeMenu({ focusTrigger: true });
  });
  resetItem.addEventListener('click', () => {
    handlers.closeMenu({ focusTrigger: true });
    handlers.resetFrame(prototype.id, frame.name);
  });
  menuBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    handlers.toggleMenu(key, frameEl, menuBtn, menu);
  });
  label.addEventListener('pointerdown', (event) => {
    handlers.startFrameDrag(event, prototype.id, frame.name);
  });
  label.addEventListener('click', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, .canvas-frame-menu')
    ) {
      return;
    }
    handlers.leaveInteract();
  });

  label.append(idSpan, viewSpan, sourceSpan, menuBtn, menu);
  return label;
}

export function createCanvasView(
  root,
  {
    onRefresh,
    onSaveCanvas,
    onLoadComments,
    onCreateComment,
    onUpdateComment,
    onDeleteComment,
  } = {}
) {
  if (!root) return null;
  const stage = root.querySelector('#canvas-stage');
  const world = root.querySelector('#canvas-world');
  const toolbar = root.querySelector('#canvas-toolbar');
  const projectLabel = root.querySelector('#canvas-project');
  const metaLabel = root.querySelector('#canvas-meta');
  const zoomResetBtn = root.querySelector('#canvas-zoom-reset');
  const zoomInBtn = root.querySelector('#canvas-zoom-in');
  const zoomOutBtn = root.querySelector('#canvas-zoom-out');
  const fitBtn = root.querySelector('#canvas-fit');
  const resetLayoutBtn = root.querySelector('#canvas-reset-layout');
  const saveEl = root.querySelector('#canvas-save');
  const saveRetryBtn = root.querySelector('#canvas-save-retry');
  const messageEl = root.querySelector('#canvas-message');
  const hintEl = root.querySelector('#canvas-hint');
  const commentToggleBtn = root.querySelector('#canvas-comment-toggle');
  const commentCountEl = root.querySelector('#comment-count');
  const commentErrorEl = root.querySelector('#comment-error');
  const commentPanel = root.querySelector('#comment-panel');
  const commentPanelContent = root.querySelector('#comment-panel-content');
  const commentDialog =
    typeof document !== 'undefined' && typeof document.getElementById === 'function'
      ? document.getElementById('comment-dialog')
      : null;
  const commentForm = commentDialog && typeof commentDialog.querySelector === 'function'
    ? commentDialog.querySelector('#comment-form')
    : null;
  const commentDialogKicker =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-dialog-kicker')
      : null;
  const commentDialogTitle =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-dialog-title')
      : null;
  const commentDialogTarget =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-dialog-target')
      : null;
  const commentDialogError =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-dialog-error')
      : null;
  const commentDialogClose =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-dialog-close')
      : null;
  const commentDialogBody =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-body')
      : null;
  const commentCancelBtn =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-cancel-btn')
      : null;
  const commentSaveBtn =
    commentDialog && typeof commentDialog.querySelector === 'function'
      ? commentDialog.querySelector('#comment-save-btn')
      : null;
  if (!stage || !world) return null;

  let slug = null;
  let layouts = [];
  let localCanvas = buildCanvasPayload([], null);
  let viewport = { x: 0, y: 0, zoom: 1 };
  let active = false;
  let ready = false;
  let fitted = false;
  let touched = false;
  let projectKey = '';
  let navigatingTimer = null;
  let drag = null;
  let frameDrag = null;
  let pinch = null;
  let spaceDown = false;
  let interacting = null;
  let openMenu = null;
  let pendingSave = null;
  let inFlightSave = null;
  let saving = false;
  let saveTimer = null;
  let savedClearTimer = null;
  const pointers = new Map();
  const frameEls = new Map();
  const pinEls = new Map();
  let comments = [];
  let commentsError = '';
  let commentsToken = 0;
  let commentMode = false;
  let activeThreadId = null;
  let panelDeleteConfirm = false;
  let panelError = '';
  let replyError = '';
  let replyDraft = '';
  let commentBusy = false;
  let composer = null;
  let composerBusy = false;
  let pinsLayer = null;

  function applyViewport() {
    world.style.transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;
    world.style.setProperty('--inv-zoom', String(1 / viewport.zoom));
    world.style.setProperty('--canvas-zoom', String(viewport.zoom));
    const grid = gridMetrics(viewport);
    stage.style.setProperty('--grid-cell', `${grid.cell}px`);
    stage.style.setProperty('--grid-major', `${grid.major}px`);
    stage.style.setProperty('--grid-ox', `${grid.offsetX}px`);
    stage.style.setProperty('--grid-oy', `${grid.offsetY}px`);
    stage.style.setProperty('--grid-major-ox', `${grid.majorOffsetX}px`);
    stage.style.setProperty('--grid-major-oy', `${grid.majorOffsetY}px`);
    if (zoomResetBtn) {
      const text = formatZoom(viewport.zoom);
      zoomResetBtn.textContent = text;
      zoomResetBtn.setAttribute('aria-label', `Zoom ${text}. Reset to 100%`);
    }
  }

  function setSaveState(state, detail = '') {
    if (savedClearTimer) {
      clearTimeout(savedClearTimer);
      savedClearTimer = null;
    }
    if (!saveEl) return;
    saveEl.classList.toggle('is-saving', state === 'saving');
    saveEl.classList.toggle('is-saved', state === 'saved');
    saveEl.classList.toggle('is-error', state === 'error');
    if (saveRetryBtn) saveRetryBtn.hidden = state !== 'error';
    if (state === 'idle') {
      saveEl.hidden = true;
      saveEl.textContent = '';
      saveEl.title = '';
      return;
    }
    saveEl.hidden = false;
    saveEl.textContent =
      state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : 'Save failed';
    saveEl.title = detail || (state === 'error' ? 'Could not save canvas.json.' : '');
    if (state === 'saved') {
      savedClearTimer = setTimeout(() => {
        savedClearTimer = null;
        setSaveState('idle');
      }, 2000);
    }
  }

  async function runSave() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (saving) return;
    if (!pendingSave || !onSaveCanvas) return;
    const payload = pendingSave;
    pendingSave = null;
    saving = true;
    inFlightSave = payload;
    if (payload.slug === slug) setSaveState('saving');
    try {
      const saved = await onSaveCanvas(payload.slug, payload.canvas);
      saving = false;
      if (inFlightSave === payload) inFlightSave = null;
      if (payload.slug === slug) {
        if (!pendingSave) localCanvas = buildCanvasPayload([], saved);
        setSaveState(pendingSave ? 'saving' : 'saved');
      }
      if (pendingSave) runSave();
    } catch (error) {
      saving = false;
      if (inFlightSave === payload) inFlightSave = null;
      if (payload.slug === slug) {
        if (!pendingSave) pendingSave = payload;
        setSaveState('error', error && error.message ? error.message : 'Could not save canvas.');
      }
    }
  }

  function flushPendingNow() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (pendingSave) runSave();
  }

  function queueSave(prototypeId) {
    if (!slug) return;
    pendingSave = {
      slug,
      canvas: buildCanvasPayload(layouts, localCanvas, prototypeId),
    };
    localCanvas = pendingSave.canvas;
    setSaveState('saving');
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      runSave();
    }, SAVE_DEBOUNCE_MS);
  }

  function markNavigating() {
    stage.classList.add('is-navigating');
    if (navigatingTimer) {
      clearTimeout(navigatingTimer);
      navigatingTimer = null;
    }
  }

  function releaseNavigatingSoon() {
    if (navigatingTimer) clearTimeout(navigatingTimer);
    navigatingTimer = setTimeout(() => {
      navigatingTimer = null;
      if (!drag && !pinch && !frameDrag) stage.classList.remove('is-navigating');
    }, 140);
  }

  function closeFrameMenu({ focusTrigger = false } = {}) {
    if (!openMenu) return;
    const { frameEl, btn, menu } = openMenu;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    frameEl.classList.remove('is-menu-open');
    openMenu = null;
    if (focusTrigger) btn.focus({ preventScroll: true });
  }

  function toggleFrameMenu(key, frameEl, btn, menu) {
    if (openMenu && openMenu.key === key) {
      closeFrameMenu();
      return;
    }
    closeFrameMenu();
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    frameEl.classList.add('is-menu-open');
    openMenu = { key, frameEl, btn, menu };
  }

  function onDocumentPointerDown(event) {
    if (!openMenu) return;
    const target = event.target;
    if (target instanceof Node && (openMenu.menu.contains(target) || openMenu.btn.contains(target))) {
      return;
    }
    closeFrameMenu();
  }

  function syncInteractUi(frameEl, isActive) {
    if (!frameEl) return;
    frameEl.classList.toggle('is-interacting', isActive);
    const iframe = frameEl.querySelector('iframe');
    if (iframe) iframe.tabIndex = isActive ? 0 : -1;
    const item = frameEl.querySelector('.frame-interact-item');
    if (item) {
      item.textContent = isActive ? 'Done' : 'Interact';
      item.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  }

  function setInteract(prototypeId, frameName, on) {
    const key = `${prototypeId}/${frameName}`;
    if (on) {
      if (interacting && interacting.key === key) return;
      if (commentMode) setCommentMode(false);
      if (interacting) syncInteractUi(frameEls.get(interacting.key), false);
      const el = frameEls.get(key);
      if (!el) return;
      interacting = { key, prototypeId, frameName };
      syncInteractUi(el, true);
      stage.classList.add('has-interaction');
    } else {
      if (interacting) syncInteractUi(frameEls.get(interacting.key), false);
      interacting = null;
      stage.classList.remove('has-interaction');
    }
  }

  function toggleInteract(prototypeId, frameName) {
    const key = `${prototypeId}/${frameName}`;
    setInteract(prototypeId, frameName, !(interacting && interacting.key === key));
  }

  function leaveInteract() {
    if (interacting) setInteract(interacting.prototypeId, interacting.frameName, false);
  }

  function reloadFrame(prototypeId, frameName) {
    if (!slug) return;
    const prototype = layouts.find((entry) => entry.id === prototypeId);
    const el = frameEls.get(`${prototypeId}/${frameName}`);
    if (!prototype || !el) return;
    const iframe = el.querySelector('iframe');
    if (!iframe) return;
    el.classList.add('is-reloading');
    if (el._reloadTimer) clearTimeout(el._reloadTimer);
    el._reloadTimer = setTimeout(() => {
      el._reloadTimer = null;
      el.classList.remove('is-reloading');
    }, 4000);
    iframe.src = frameUrl(slug, prototype, frameName);
  }

  function resetFrame(prototypeId, frameName) {
    const result = resetFramePosition(layouts, prototypeId, frameName);
    if (!result.changed) return;
    layouts = result.layouts;
    syncFramePositions();
    queueSave(prototypeId);
  }

  function resetLayout() {
    if (!active || !ready || layouts.length === 0) return;
    cancelFrameDrag();
    closeFrameMenu();
    const result = resetAllFramePositions(layouts);
    if (result.changed) {
      layouts = result.layouts;
      syncFramePositions();
      queueSave();
    }
    fitToContent();
  }

  function locateFrame(prototypeId, frameName) {
    for (const prototype of layouts) {
      if (prototype.id !== prototypeId) continue;
      const frame = (prototype.frames || []).find((entry) => entry.name === frameName);
      if (frame) return { prototype, frame };
    }
    return null;
  }

  function applyFramePosition(prototypeId, frameName, x, y) {
    const found = locateFrame(prototypeId, frameName);
    if (!found) return false;
    found.frame.x = x;
    found.frame.y = y;
    const el = frameEls.get(`${prototypeId}/${frameName}`);
    if (el) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
    syncPinPositions();
    return true;
  }

  function onFramePointerMove(event) {
    if (!frameDrag || event.pointerId !== frameDrag.pointerId) return;
    const dx = (event.clientX - frameDrag.startX) / viewport.zoom;
    const dy = (event.clientY - frameDrag.startY) / viewport.zoom;
    const x = Math.round(frameDrag.origX + dx);
    const y = Math.round(frameDrag.origY + dy);
    if (x === frameDrag.lastX && y === frameDrag.lastY) return;
    frameDrag.lastX = x;
    frameDrag.lastY = y;
    frameDrag.moved = true;
    applyFramePosition(frameDrag.prototypeId, frameDrag.frameName, x, y);
    event.preventDefault();
  }

  function detachFrameDrag() {
    if (!frameDrag) return null;
    const current = frameDrag;
    frameDrag = null;
    window.removeEventListener('pointermove', onFramePointerMove);
    window.removeEventListener('pointerup', onFramePointerEnd);
    window.removeEventListener('pointercancel', onFramePointerEnd);
    const el = frameEls.get(`${current.prototypeId}/${current.frameName}`);
    if (el) el.classList.remove('is-dragging');
    if (current.label) current.label.classList.remove('is-grabbing');
    stage.classList.remove('is-dragging-frame');
    return current;
  }

  function onFramePointerEnd(event) {
    if (!frameDrag || event.pointerId !== frameDrag.pointerId) return;
    const ended = detachFrameDrag();
    releaseNavigatingSoon();
    if (ended && ended.moved) queueSave(ended.prototypeId);
  }

  function cancelFrameDrag() {
    if (!frameDrag) return;
    const cancelled = detachFrameDrag();
    if (cancelled && cancelled.moved) {
      applyFramePosition(cancelled.prototypeId, cancelled.frameName, cancelled.origX, cancelled.origY);
    }
    releaseNavigatingSoon();
  }

  function startFrameDrag(event, prototypeId, frameName) {
    if (!active || !ready || spaceDown) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, input, select, textarea, .canvas-frame-menu')
    ) {
      return;
    }
    if (frameDrag) return;
    const found = locateFrame(prototypeId, frameName);
    const el = frameEls.get(`${prototypeId}/${frameName}`);
    if (!found || !el) return;
    closeFrameMenu();
    const label = el.querySelector('.canvas-frame-label');
    frameDrag = {
      pointerId: event.pointerId,
      prototypeId,
      frameName,
      startX: event.clientX,
      startY: event.clientY,
      origX: found.frame.x,
      origY: found.frame.y,
      lastX: found.frame.x,
      lastY: found.frame.y,
      moved: false,
      label,
    };
    el.classList.add('is-dragging');
    if (label) label.classList.add('is-grabbing');
    stage.classList.add('is-dragging-frame');
    markNavigating();
    window.addEventListener('pointermove', onFramePointerMove);
    window.addEventListener('pointerup', onFramePointerEnd);
    window.addEventListener('pointercancel', onFramePointerEnd);
    if (label) label.focus({ preventScroll: true });
    event.preventDefault();
    event.stopPropagation();
  }

  function nudgeFrame(prototypeId, frameName, dx, dy) {
    const found = locateFrame(prototypeId, frameName);
    if (!found) return;
    if (!applyFramePosition(prototypeId, frameName, found.frame.x + dx, found.frame.y + dy)) {
      return;
    }
    queueSave(prototypeId);
  }

  function fitToContent() {
    if (!active || !ready) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const padding = rect.width < 700 ? 28 : FIT_PADDING;
    const bounds = layoutBounds(layouts);
    viewport = bounds
      ? fitBounds(bounds, { width: rect.width, height: rect.height }, padding)
      : centerViewport({ width: rect.width, height: rect.height });
    fitted = true;
    touched = false;
    applyViewport();
  }

  function syncFramePositions() {
    for (const prototype of layouts) {
      for (const frame of prototype.frames) {
        const el = frameEls.get(`${prototype.id}/${frame.name}`);
        if (!el) continue;
        el.style.left = `${frame.x}px`;
        el.style.top = `${frame.y}px`;
        el.style.width = `${frame.width}px`;
        el.style.height = `${frame.height}px`;
        el.style.setProperty('--frame-width', String(frame.width));
        el.dataset.source = frame.source;
      }
    }
    syncPinPositions();
  }

  function commentFrameExists(prototypeId, frameName) {
    return layouts.some(
      (prototype) =>
        prototype.id === prototypeId &&
        (prototype.frames || []).some((frame) => frame.name === frameName)
    );
  }

  function findComment(id) {
    return comments.find((comment) => comment && comment.id === id) || null;
  }

  function syncPinPositions() {
    if (!pinsLayer) return;
    for (const comment of comments) {
      const pin = pinEls.get(comment.id);
      if (!pin) continue;
      const prototype = layouts.find((entry) => entry.id === comment.prototypeId);
      const frame =
        prototype &&
        (prototype.frames || []).find((entry) => entry.name === comment.frame);
      if (!frame) continue;
      const point = anchorToWorld(frame, comment.anchor);
      pin.style.left = `${point.x}px`;
      pin.style.top = `${point.y}px`;
    }
  }

  function createPin(comment, displayNumber) {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = `canvas-pin is-${comment.status}`;
    if (comment.id === activeThreadId) pin.classList.add('is-active');
    pin.dataset.commentId = comment.id;
    pin.dataset.prototype = comment.prototypeId;
    pin.dataset.frame = comment.frame;
    pin.textContent = String(displayNumber);
    pin.setAttribute('aria-label', commentPinLabel(comment));
    pin.setAttribute('aria-pressed', comment.id === activeThreadId ? 'true' : 'false');
    pin.title = `${comment.id} · ${comment.status}`;
    pin.addEventListener('pointerdown', (event) => event.stopPropagation());
    pin.addEventListener('click', (event) => {
      event.stopPropagation();
      if (interacting) return;
      openThread(comment.id);
    });
    return pin;
  }

  function visibleComments() {
    return sortComments(comments).filter((comment) =>
      commentFrameExists(comment.prototypeId, comment.frame)
    );
  }

  function renderPins() {
    if (!pinsLayer) return;
    pinEls.clear();
    const ordered = visibleComments();
    const next = [];
    ordered.forEach((comment, index) => {
      const pin = createPin(comment, index + 1);
      pinEls.set(comment.id, pin);
      next.push(pin);
    });
    pinsLayer.replaceChildren(...next);
    syncPinPositions();
  }

  function syncCommentUi() {
    const openCount = openCommentCount(comments);
    if (commentCountEl) commentCountEl.textContent = String(openCount);
    if (commentToggleBtn) {
      commentToggleBtn.setAttribute('aria-pressed', commentMode ? 'true' : 'false');
      commentToggleBtn.classList.toggle('is-active', commentMode);
      commentToggleBtn.title = `Place comments on frames (C) · ${openCount} open`;
    }
    if (commentErrorEl) {
      commentErrorEl.hidden = !commentsError;
      commentErrorEl.textContent = commentsError || '';
      commentErrorEl.title = commentsError || '';
    }
  }

  function setCommentMode(next) {
    const on = Boolean(next);
    if (on === commentMode) {
      syncCommentUi();
      return;
    }
    commentMode = on;
    if (on) {
      leaveInteract();
      closeFrameMenu();
      stage.classList.add('is-comment-mode');
    } else {
      stage.classList.remove('is-comment-mode');
    }
    syncCommentUi();
  }

  function commentEl(tagName, className, text) {
    const node = document.createElement(tagName);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function commentButton(className, text, onClick) {
    const button = commentEl('button', className, text);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function renderPanel() {
    if (!commentPanel || !commentPanelContent) return;
    const ordered = visibleComments();
    const index = activeThreadId
      ? ordered.findIndex((comment) => comment.id === activeThreadId)
      : -1;
    const comment = index >= 0 ? ordered[index] : null;
    if (!comment) {
      activeThreadId = null;
      commentPanel.hidden = true;
      commentPanelContent.replaceChildren();
      return;
    }
    commentPanel.hidden = false;
    commentPanelContent.replaceChildren();

    const head = commentEl('div', 'comment-panel-head');
    const headText = commentEl('div', 'comment-panel-head-text');
    headText.append(
      commentEl('p', 'eyebrow comment-panel-kicker', `Comment #${index + 1} · ${comment.id}`),
      commentEl('h2', 'comment-panel-title', comment.prototypeId),
      commentEl(
        'p',
        'comment-panel-target',
        `${frameLabelFor(comment.frame)} · point (${Number(comment.anchor.x).toFixed(2)}, ${Number(comment.anchor.y).toFixed(2)})`
      )
    );
    const closeBtn = commentButton('dialog-close comment-panel-close', '', () => closeThread());
    closeBtn.setAttribute('aria-label', 'Close comment thread');
    const closeGlyph = commentEl('span', '', '×');
    closeGlyph.setAttribute('aria-hidden', 'true');
    closeBtn.append(closeGlyph);
    head.append(headText, closeBtn);

    if (panelError) {
      const errorBox = commentEl('div', 'form-error comment-panel-error', panelError);
      errorBox.setAttribute('role', 'alert');
      commentPanelContent.append(head, errorBox);
    } else {
      commentPanelContent.append(head);
    }

    const meta = commentEl('div', 'comment-meta');
    meta.append(
      commentEl('span', `comment-pill is-${comment.status}`, comment.status),
      commentEl('span', 'comment-author', comment.author),
      commentEl(
        'span',
        'comment-time',
        formatCommentTime(comment.updatedAt || comment.createdAt)
      )
    );
    const body = commentEl('p', 'comment-body', comment.body);
    commentPanelContent.append(meta, body);

    if (Array.isArray(comment.replies) && comment.replies.length > 0) {
      const replies = commentEl('div', 'comment-replies');
      for (const reply of comment.replies) {
        const item = commentEl('article', 'comment-reply');
        const replyMeta = commentEl('div', 'comment-meta');
        replyMeta.append(
          commentEl('span', 'comment-author', reply.author),
          commentEl('span', 'comment-time', formatCommentTime(reply.createdAt))
        );
        item.append(replyMeta, commentEl('p', 'comment-body', reply.body));
        replies.append(item);
      }
      commentPanelContent.append(replies);
    }

    const replyBox = commentEl('div', 'comment-reply-box');
    const textarea = document.createElement('textarea');
    textarea.className = 'comment-reply-input';
    textarea.setAttribute('rows', '2');
    textarea.setAttribute('maxlength', String(MAX_COMMENT_BODY));
    textarea.setAttribute('aria-label', `Reply to ${comment.id}`);
    textarea.placeholder = 'Reply to this comment…';
    textarea.value = replyDraft;
    textarea.addEventListener('input', () => {
      replyDraft = textarea.value;
    });
    textarea.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        submitReply(comment.id);
      }
    });
    const replyErrorEl = commentEl('p', 'field-error', replyError || '');
    replyErrorEl.hidden = !replyError;
    const replyBtn = commentButton(
      'btn btn-primary comment-reply-submit',
      commentBusy ? 'Replying…' : 'Reply',
      () => submitReply(comment.id)
    );
    replyBtn.disabled = commentBusy;
    replyBox.append(textarea, replyErrorEl, replyBtn);
    commentPanelContent.append(replyBox);

    const footer = commentEl('div', 'comment-actions');
    const toggleBtn = commentButton(
      'btn comment-status-btn',
      comment.status === 'open' ? 'Resolve' : 'Reopen',
      () => changeCommentStatus(comment.id, comment.status === 'open' ? 'resolved' : 'open')
    );
    toggleBtn.disabled = commentBusy;
    footer.append(toggleBtn);

    if (panelDeleteConfirm) {
      const confirm = commentEl('div', 'delete-confirm comment-delete-confirm');
      const count = comment.replies.length;
      confirm.append(
        commentEl(
          'p',
          '',
          `Delete ${comment.id}${count ? ` and its ${count} ${count === 1 ? 'reply' : 'replies'}` : ''}? This cannot be undone.`
        )
      );
      const confirmActions = commentEl('div', 'delete-actions');
      const confirmBtn = commentButton(
        'btn btn-danger-solid comment-delete-confirm-btn',
        commentBusy ? 'Deleting…' : 'Delete comment',
        () => deleteThread(comment.id)
      );
      confirmBtn.disabled = commentBusy;
      const cancelBtn = commentButton('btn comment-delete-cancel-btn', 'Cancel', () => {
        panelDeleteConfirm = false;
        renderPanel();
      });
      cancelBtn.disabled = commentBusy;
      confirmActions.append(confirmBtn, cancelBtn);
      confirm.append(confirmActions);
      footer.append(confirm);
    } else {
      const deleteBtn = commentButton(
        'btn btn-danger comment-delete-btn',
        'Delete',
        () => {
          panelDeleteConfirm = true;
          panelError = '';
          renderPanel();
        }
      );
      deleteBtn.disabled = commentBusy;
      footer.append(deleteBtn);
    }
    commentPanelContent.append(footer);
  }

  function openThread(id) {
    if (!findComment(id)) return;
    if (activeThreadId !== id) {
      replyDraft = '';
      replyError = '';
      panelDeleteConfirm = false;
    }
    activeThreadId = id;
    panelError = '';
    renderPins();
    renderPanel();
    if (commentPanel && typeof commentPanel.focus === 'function') {
      commentPanel.focus({ preventScroll: true });
    }
  }

  function closeThread() {
    if (!activeThreadId) return;
    const previousId = activeThreadId;
    activeThreadId = null;
    panelDeleteConfirm = false;
    panelError = '';
    replyError = '';
    replyDraft = '';
    renderPins();
    renderPanel();
    const pin = pinEls.get(previousId);
    if (pin && typeof pin.focus === 'function') pin.focus({ preventScroll: true });
  }

  async function submitReply(commentId) {
    if (commentBusy) return;
    const check = validateCommentBody(replyDraft, 'Reply');
    if (!check.ok) {
      replyError = check.error;
      renderPanel();
      return;
    }
    if (!onUpdateComment || !slug) {
      replyError = 'Could not save reply.';
      renderPanel();
      return;
    }
    commentBusy = true;
    panelError = '';
    replyError = '';
    renderPanel();
    try {
      const updated = await onUpdateComment(slug, commentId, {
        reply: { body: check.value, author: 'human' },
      });
      if (!updated || !updated.id) throw new Error('Could not save reply.');
      comments = replaceComment(comments, updated);
      replyDraft = '';
    } catch (error) {
      replyError = error && error.message ? error.message : 'Could not save reply.';
    } finally {
      commentBusy = false;
      renderPins();
      syncCommentUi();
      renderPanel();
    }
  }

  async function changeCommentStatus(commentId, status) {
    if (commentBusy) return;
    if (!onUpdateComment || !slug) {
      panelError = 'Could not update comment.';
      renderPanel();
      return;
    }
    commentBusy = true;
    panelError = '';
    renderPanel();
    try {
      const updated = await onUpdateComment(slug, commentId, { status });
      if (!updated || !updated.id) throw new Error('Could not update comment.');
      comments = replaceComment(comments, updated);
      panelDeleteConfirm = false;
    } catch (error) {
      panelError = error && error.message ? error.message : 'Could not update comment.';
    } finally {
      commentBusy = false;
      renderPins();
      syncCommentUi();
      renderPanel();
    }
  }

  async function deleteThread(commentId) {
    if (commentBusy) return;
    if (!onDeleteComment || !slug) {
      panelError = 'Could not delete comment.';
      renderPanel();
      return;
    }
    commentBusy = true;
    panelError = '';
    renderPanel();
    try {
      await onDeleteComment(slug, commentId);
      comments = removeCommentFromList(comments, commentId);
      if (activeThreadId === commentId) activeThreadId = null;
      panelDeleteConfirm = false;
      replyDraft = '';
      replyError = '';
    } catch (error) {
      panelError = error && error.message ? error.message : 'Could not delete comment.';
    } finally {
      commentBusy = false;
      renderPins();
      syncCommentUi();
      renderPanel();
    }
  }

  async function loadProjectComments(targetSlug) {
    const token = ++commentsToken;
    if (!onLoadComments || !targetSlug) {
      comments = [];
      commentsError = '';
      renderPins();
      syncCommentUi();
      renderPanel();
      return;
    }
    try {
      const payload = await onLoadComments(targetSlug);
      if (token !== commentsToken || targetSlug !== slug) return;
      comments = sortComments(extractCommentList(payload));
      commentsError = '';
    } catch (error) {
      if (token !== commentsToken || targetSlug !== slug) return;
      comments = [];
      commentsError =
        error && error.message ? error.message : 'Could not load comments.';
    }
    renderPins();
    syncCommentUi();
    renderPanel();
  }

  function setComposerError(message) {
    if (commentDialogError) {
      commentDialogError.hidden = !message;
      commentDialogError.textContent = message || '';
    }
    if (commentDialogBody) {
      if (message) commentDialogBody.setAttribute('aria-invalid', 'true');
      else commentDialogBody.removeAttribute('aria-invalid');
    }
  }

  function resetComposer() {
    const wasOpen = Boolean(composer || composerBusy);
    composer = null;
    composerBusy = false;
    if (wasOpen && typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('dialog-open');
    }
    setComposerError('');
    if (commentSaveBtn) {
      commentSaveBtn.disabled = false;
      commentSaveBtn.textContent = 'Save comment';
    }
    if (commentCancelBtn) commentCancelBtn.disabled = false;
  }

  function openComposer(prototype, frame, anchor) {
    if (
      !commentDialog ||
      typeof commentDialog.showModal !== 'function' ||
      interacting ||
      !commentMode
    ) {
      return;
    }
    const point = normalizeAnchor(anchor);
    composer = {
      prototypeId: prototype.id,
      frameName: frame.name,
      frameLabel: frame.label || frameLabelFor(frame.name),
      anchor: point,
    };
    if (commentDialogKicker) commentDialogKicker.textContent = 'New comment';
    if (commentDialogTitle) {
      commentDialogTitle.textContent = `${prototype.id} · ${composer.frameLabel}`;
    }
    if (commentDialogTarget) {
      commentDialogTarget.textContent = `${frame.name} · point (${point.x.toFixed(2)}, ${point.y.toFixed(2)})`;
    }
    if (commentDialogBody) commentDialogBody.value = '';
    setComposerError('');
    composerBusy = false;
    if (commentSaveBtn) {
      commentSaveBtn.disabled = false;
      commentSaveBtn.textContent = 'Save comment';
    }
    if (commentCancelBtn) commentCancelBtn.disabled = false;
    commentDialog.showModal();
    document.body.classList.add('dialog-open');
    if (commentDialogBody && typeof commentDialogBody.focus === 'function') {
      commentDialogBody.focus();
    }
  }

  function closeComposer() {
    if (commentDialog && commentDialog.open && typeof commentDialog.close === 'function') {
      commentDialog.close();
    }
    resetComposer();
  }

  async function submitComposer() {
    if (!composer || composerBusy) return;
    const check = validateCommentBody(commentDialogBody ? commentDialogBody.value : '');
    if (!check.ok) {
      setComposerError(check.error);
      if (commentDialogBody && typeof commentDialogBody.focus === 'function') {
        commentDialogBody.focus();
      }
      return;
    }
    if (!onCreateComment || !slug) {
      setComposerError('Could not save comment.');
      return;
    }
    const target = composer;
    composerBusy = true;
    setComposerError('');
    if (commentSaveBtn) {
      commentSaveBtn.disabled = true;
      commentSaveBtn.textContent = 'Saving…';
    }
    if (commentCancelBtn) commentCancelBtn.disabled = true;
    try {
      const created = await onCreateComment(slug, {
        prototypeId: target.prototypeId,
        frame: target.frameName,
        anchor: { x: target.anchor.x, y: target.anchor.y },
        body: check.value,
        author: 'human',
      });
      if (!created || !created.id) throw new Error('Could not save comment.');
      comments = replaceComment(comments, created);
      if (commentDialog && commentDialog.open && typeof commentDialog.close === 'function') {
        commentDialog.close();
      }
      resetComposer();
      renderPins();
      syncCommentUi();
    } catch (error) {
      composerBusy = false;
      if (commentSaveBtn) {
        commentSaveBtn.disabled = false;
        commentSaveBtn.textContent = 'Save comment';
      }
      if (commentCancelBtn) commentCancelBtn.disabled = false;
      setComposerError(error && error.message ? error.message : 'Could not save comment.');
      if (commentDialogBody && typeof commentDialogBody.focus === 'function') {
        commentDialogBody.focus();
      }
    }
  }

  function renderPinsLayer() {
    pinsLayer = document.createElement('div');
    pinsLayer.className = 'canvas-pins';
    world.append(pinsLayer);
    renderPins();
  }

  function renderWorld() {
    closeFrameMenu();
    world.replaceChildren();
    frameEls.clear();
    pinEls.clear();
    pinsLayer = null;
    if (layouts.length === 0) {
      renderPinsLayer();
      return;
    }

    const handlers = {
      closeMenu: closeFrameMenu,
      toggleMenu: toggleFrameMenu,
      toggleInteract,
      leaveInteract,
      reloadFrame,
      resetFrame,
      startFrameDrag,
    };

    for (const prototype of layouts) {
      for (const frame of prototype.frames) {
        const frameEl = document.createElement('article');
        frameEl.className = 'canvas-frame';
        frameEl.dataset.frame = frame.name;
        frameEl.dataset.prototype = prototype.id;
        frameEl.dataset.source = frame.source;
        frameEl.style.left = `${frame.x}px`;
        frameEl.style.top = `${frame.y}px`;
        frameEl.style.width = `${frame.width}px`;
        frameEl.style.height = `${frame.height}px`;
        frameEl.style.setProperty('--frame-width', String(frame.width));
        frameEl.setAttribute(
          'aria-label',
          `${prototype.id} ${frame.label} frame from ${frame.source}`
        );

        const label = buildLabel(prototype, frame, frameEl, slug, handlers);

        const view = document.createElement('div');
        view.className = 'canvas-frame-view';
        view.title = 'Double-click to interact';
        const iframe = document.createElement('iframe');
        iframe.src = frameUrl(slug, prototype, frame.name);
        iframe.title = `${prototype.id} ${frame.label} (${frame.source})`;
        iframe.width = String(frame.width);
        iframe.height = String(frame.height);
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups');
        iframe.setAttribute('loading', 'lazy');
        iframe.setAttribute('tabindex', '-1');
        iframe.addEventListener('load', () => {
          frameEl.classList.remove('is-reloading');
          if (frameEl._reloadTimer) {
            clearTimeout(frameEl._reloadTimer);
            frameEl._reloadTimer = null;
          }
        });
        view.append(iframe);
        view.addEventListener('click', (event) => {
          if (!active || !ready || spaceDown || !commentMode || interacting) return;
          if (event.target instanceof Element && event.target.closest('button, a')) return;
          event.preventDefault();
          event.stopPropagation();
          const rect = stage.getBoundingClientRect();
          const worldPoint = {
            x: (event.clientX - rect.left - viewport.x) / viewport.zoom,
            y: (event.clientY - rect.top - viewport.y) / viewport.zoom,
          };
          openComposer(prototype, frame, worldToAnchor(frame, worldPoint));
        });
        view.addEventListener('dblclick', (event) => {
          if (!active || !ready || spaceDown || commentMode) return;
          event.preventDefault();
          setInteract(prototype.id, frame.name, true);
        });

        frameEl.append(label, view);
        world.append(frameEl);
        frameEls.set(`${prototype.id}/${frame.name}`, frameEl);
      }
    }
    renderPinsLayer();
  }

  function buildMessagePanel(spec) {
    const panel = document.createElement('div');
    panel.className = 'canvas-message-panel';
    if (spec.eyebrow) {
      const eyebrow = document.createElement('p');
      eyebrow.className = 'eyebrow';
      eyebrow.textContent = spec.eyebrow;
      panel.append(eyebrow);
    }
    if (spec.title) {
      const title = document.createElement('h2');
      title.textContent = spec.title;
      panel.append(title);
    }
    if (spec.body) {
      const body = document.createElement('p');
      body.className = 'canvas-message-body';
      body.textContent = spec.body;
      panel.append(body);
    }
    if (spec.code) {
      const code = document.createElement('code');
      code.textContent = spec.code;
      panel.append(code);
    }
    if (spec.actionLabel) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.textContent = spec.actionLabel;
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        if (spec.onAction) spec.onAction();
        else if (onRefresh) onRefresh();
      });
      panel.append(button);
    }
    return panel;
  }

  function showPassiveMessage(spec) {
    if (!messageEl) return;
    messageEl.replaceChildren();
    messageEl.hidden = false;
    messageEl.classList.add('is-passive');
    messageEl.append(buildMessagePanel(spec));
  }

  function hideMessage() {
    if (!messageEl) return;
    messageEl.hidden = true;
    messageEl.classList.remove('is-passive');
    messageEl.replaceChildren();
  }

  function showMessage(spec = {}) {
    if (slug) {
      if (pendingSave || saveTimer) flushPendingNow();
      setSaveState('idle');
    }
    slug = null;
    ready = false;
    layouts = [];
    projectKey = '';
    frameEls.clear();
    if (interacting) {
      interacting = null;
      stage.classList.remove('has-interaction');
    }
    cancelFrameDrag();
    closeFrameMenu();
    world.replaceChildren();
    if (toolbar) toolbar.hidden = true;
    if (resetLayoutBtn) resetLayoutBtn.disabled = true;
    if (hintEl) hintEl.hidden = true;
    stage.classList.remove('is-navigating', 'is-panning', 'is-space');
    fitted = false;
    touched = false;
    if (!messageEl) return;
    messageEl.replaceChildren();
    messageEl.hidden = false;
    messageEl.classList.remove('is-passive');
    messageEl.append(buildMessagePanel(spec));
  }

  function update(data = {}) {
    const nextSlug = data.slug;
    const prototypes = Array.isArray(data.prototypes) ? data.prototypes : [];
    const slugChanged = nextSlug !== slug;
    if (slugChanged) {
      if (slug) flushPendingNow();
      setSaveState('idle');
      if (interacting) setInteract(interacting.prototypeId, interacting.frameName, false);
      cancelFrameDrag();
      closeFrameMenu();
      if (commentMode) setCommentMode(false);
      if (commentDialog && commentDialog.open) closeComposer();
      commentsToken += 1;
      comments = [];
      commentsError = '';
      activeThreadId = null;
      panelDeleteConfirm = false;
      panelError = '';
      replyError = '';
      replyDraft = '';
      commentBusy = false;
      resetComposer();
      renderPanel();
      syncCommentUi();
    }
    slug = nextSlug;
    ready = true;
    const dirty = Boolean(
      (pendingSave && pendingSave.slug === nextSlug) ||
        (inFlightSave && inFlightSave.slug === nextSlug)
    );
    if (slugChanged || !dirty) {
      localCanvas = buildCanvasPayload([], data.canvas);
    }
    layouts = resolveLayout(prototypes, localCanvas);
    if (resetLayoutBtn) resetLayoutBtn.disabled = layouts.length === 0;

    if (projectLabel) {
      const name =
        (data.project && (data.project.name || data.project.slug)) || data.slug || '';
      projectLabel.textContent = name;
    }
    if (metaLabel) {
      const count = prototypes.length;
      const frames = count * FRAME_COUNT;
      metaLabel.textContent =
        `${count} ${count === 1 ? 'prototype' : 'prototypes'} · ` +
        `${frames} ${frames === 1 ? 'frame' : 'frames'}`;
    }

    const key = `${slug}|${prototypes
      .map((prototype) => `${prototype.id}:${prototype.hasMobile ? 1 : 0}`)
      .join(',')}`;
    if (key !== projectKey) {
      projectKey = key;
      fitted = false;
      touched = false;
      viewport = { x: 0, y: 0, zoom: 1 };
      if (interacting) setInteract(interacting.prototypeId, interacting.frameName, false);
      cancelFrameDrag();
      renderWorld();
    } else {
      syncFramePositions();
      if (interacting && !frameEls.has(interacting.key)) {
        setInteract(interacting.prototypeId, interacting.frameName, false);
      }
    }

    if (layouts.length === 0) {
      showPassiveMessage({
        eyebrow: 'Canvas',
        title: 'No prototypes yet',
        body: 'This canvas is ready to pan and zoom. Add a prototype at:',
        code: 'prototypes/<taskId>/<slug>/index.html',
        actionLabel: 'Refresh',
      });
    } else {
      hideMessage();
    }
    if (toolbar) toolbar.hidden = false;
    if (hintEl) hintEl.hidden = false;
    syncCommentUi();
    loadProjectComments(nextSlug);
    applyViewport();

    if (active) {
      if (!fitted) {
        requestAnimationFrame(() => {
          if (active && ready && !fitted) fitToContent();
        });
      } else if (!touched) {
        fitToContent();
      }
    }
  }

  function setActive(next) {
    active = Boolean(next);
    document.body.classList.toggle('is-canvas', active);
    if (active) {
      if (ready && !fitted) {
        requestAnimationFrame(() => {
          if (active && ready && !fitted) fitToContent();
        });
      } else {
        applyViewport();
      }
    } else {
      spaceDown = false;
      stage.classList.remove('is-space', 'is-panning');
      drag = null;
      pinch = null;
      pointers.clear();
      cancelFrameDrag();
      closeFrameMenu();
      if (commentMode) setCommentMode(false);
      if (commentDialog && commentDialog.open) closeComposer();
      if (interacting) setInteract(interacting.prototypeId, interacting.frameName, false);
    }
  }

  function stagePoint(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function zoomBy(factor, point) {
    if (!active || !ready) return;
    const rect = stage.getBoundingClientRect();
    const anchor = point || { x: rect.width / 2, y: rect.height / 2 };
    const nextZoom = clampZoom(viewport.zoom * factor);
    if (nextZoom === viewport.zoom) return;
    viewport = zoomAt(viewport, anchor, nextZoom);
    touched = true;
    fitted = true;
    applyViewport();
  }

  function resetZoom() {
    if (!active || !ready) return;
    const rect = stage.getBoundingClientRect();
    const anchor = { x: rect.width / 2, y: rect.height / 2 };
    viewport = zoomAt(viewport, anchor, 1);
    touched = true;
    fitted = true;
    applyViewport();
  }

  function isBackground(target) {
    return !(target instanceof Element && target.closest('.canvas-frame'));
  }

  function isInteractiveTarget(target) {
    return (
      target instanceof Element &&
      Boolean(
        target.closest(
          'button, a, input, select, textarea, [contenteditable="true"], .canvas-frame-menu, .comment-panel'
        )
      )
    );
  }

  function onPointerDown(event) {
    if (!active || !ready) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (isInteractiveTarget(event.target)) return;
    if (
      commentMode &&
      event.target instanceof Element &&
      event.target.closest('.canvas-frame-view')
    ) {
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2) {
      const entries = [...pointers.entries()];
      const [a, b] = entries.map((entry) => entry[1]);
      pinch = {
        ids: entries.map((entry) => entry[0]),
        distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
      drag = null;
      stage.classList.remove('is-panning');
      markNavigating();
      event.preventDefault();
      return;
    }

    if (pointers.size > 2) return;
    if (!spaceDown && !isBackground(event.target)) {
      pointers.delete(event.pointerId);
      return;
    }

    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      viewX: viewport.x,
      viewY: viewport.y,
    };
    stage.classList.add('is-panning');
    markNavigating();
    try {
      stage.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail if the pointer is already gone.
    }
    stage.focus({ preventScroll: true });
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!active) return;
    if (pointers.has(event.pointerId)) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (pinch && pointers.size >= 2) {
      const a = pointers.get(pinch.ids[0]);
      const b = pointers.get(pinch.ids[1]);
      if (!a || !b) return;
      const rect = stage.getBoundingClientRect();
      const prevMid = {
        x: pinch.mid.x - rect.left,
        y: pinch.mid.y - rect.top,
      };
      const midClient = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const mid = { x: midClient.x - rect.left, y: midClient.y - rect.top };
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const factor = distance / pinch.distance;
      const worldX = (prevMid.x - viewport.x) / viewport.zoom;
      const worldY = (prevMid.y - viewport.y) / viewport.zoom;
      const zoom = clampZoom(viewport.zoom * factor);
      viewport = { zoom, x: mid.x - worldX * zoom, y: mid.y - worldY * zoom };
      pinch = { ids: pinch.ids, distance, mid: midClient };
      touched = true;
      fitted = true;
      applyViewport();
      event.preventDefault();
      return;
    }

    if (drag && drag.pointerId === event.pointerId) {
      viewport = {
        ...viewport,
        x: drag.viewX + (event.clientX - drag.startX),
        y: drag.viewY + (event.clientY - drag.startY),
      };
      touched = true;
      fitted = true;
      applyViewport();
      event.preventDefault();
    }
  }

  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (drag && drag.pointerId === event.pointerId) {
      drag = null;
      stage.classList.remove('is-panning');
      releaseNavigatingSoon();
      try {
        stage.releasePointerCapture(event.pointerId);
      } catch {
        // Capture may already be released.
      }
    }
    if (pinch && !pinch.ids.every((id) => pointers.has(id))) {
      pinch = null;
      if (!drag) releaseNavigatingSoon();
    }
  }

  function onWheel(event) {
    if (!active || !ready) return;
    if (event.target instanceof Element && event.target.closest('.comment-panel')) return;
    event.preventDefault();
    closeFrameMenu();
    const point = stagePoint(event);
    if (event.ctrlKey || event.metaKey) {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1;
      const factor = Math.exp(-event.deltaY * unit * 0.0015);
      const nextZoom = clampZoom(viewport.zoom * factor);
      if (nextZoom !== viewport.zoom) {
        viewport = zoomAt(viewport, point, nextZoom);
        touched = true;
        fitted = true;
        applyViewport();
      }
    } else {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1;
      viewport = panBy(viewport, -event.deltaX * unit, -event.deltaY * unit);
      touched = true;
      fitted = true;
      applyViewport();
    }
    markNavigating();
    releaseNavigatingSoon();
  }

  function isTypingTarget(target) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('input, textarea, select, dialog[open], [contenteditable="true"]'));
  }

  function onKeyDown(event) {
    if (!active || !ready) return;
    if (commentDialog && commentDialog.open) return;
    if (isTypingTarget(event.target)) return;

    if (event.key === 'Escape') {
      if (openMenu) {
        event.preventDefault();
        closeFrameMenu({ focusTrigger: true });
        return;
      }
      if (frameDrag) {
        event.preventDefault();
        cancelFrameDrag();
        return;
      }
      if (activeThreadId) {
        event.preventDefault();
        closeThread();
        return;
      }
      if (interacting) {
        event.preventDefault();
        setInteract(interacting.prototypeId, interacting.frameName, false);
        stage.focus({ preventScroll: true });
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'c' || event.key === 'C') {
      event.preventDefault();
      setCommentMode(!commentMode);
      return;
    }

    const label =
      event.target instanceof Element && !openMenu
        ? event.target.closest('.canvas-frame-label')
        : null;
    if (label) {
      const vectors = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const vector = vectors[event.key];
      if (vector) {
        event.preventDefault();
        const step = event.shiftKey ? 100 : 10;
        nudgeFrame(
          label.dataset.prototype,
          label.dataset.frame,
          vector[0] * step,
          vector[1] * step
        );
        return;
      }
    }

    if (event.code === 'Space' || event.key === ' ') {
      if (event.target instanceof Element && event.target.closest('button, a, [role="button"]')) {
        return;
      }
      if (!spaceDown) {
        spaceDown = true;
        stage.classList.add('is-space');
      }
      event.preventDefault();
      return;
    }
    if (event.key === '0' || event.code === 'Numpad0') {
      event.preventDefault();
      fitToContent();
      return;
    }
    if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
      event.preventDefault();
      zoomBy(ZOOM_STEP);
      return;
    }
    if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') {
      event.preventDefault();
      zoomBy(1 / ZOOM_STEP);
    }
  }

  function onKeyUp(event) {
    if (event.code === 'Space' || event.key === ' ') {
      if (spaceDown) {
        spaceDown = false;
        stage.classList.remove('is-space');
      }
    }
  }

  function onBlur() {
    spaceDown = false;
    drag = null;
    pinch = null;
    pointers.clear();
    cancelFrameDrag();
    closeFrameMenu();
    stage.classList.remove('is-space', 'is-panning', 'is-navigating');
  }

  function onPageHide() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!onSaveCanvas) return;
    const payload = pendingSave || inFlightSave;
    if (!payload) return;
    if (pendingSave) pendingSave = null;
    try {
      const result = onSaveCanvas(payload.slug, payload.canvas, { keepalive: true });
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
      // Best-effort flush while the page unloads.
    }
  }

  const handleZoomIn = () => zoomBy(ZOOM_STEP);
  const handleZoomOut = () => zoomBy(1 / ZOOM_STEP);
  const handleZoomReset = () => resetZoom();
  const handleFit = () => fitToContent();
  const handleResetLayout = () => resetLayout();
  const handleRetrySave = () => {
    if (pendingSave && !saving) runSave();
  };
  const handleToggleComment = () => {
    if (!active || !ready) return;
    setCommentMode(!commentMode);
  };
  const handleComposerClose = () => resetComposer();
  const handleComposerCancel = (event) => {
    if (composerBusy) {
      event.preventDefault();
      return;
    }
    resetComposer();
  };
  const handleComposerClick = (event) => {
    if (event.target === commentDialog && !composerBusy) closeComposer();
  };
  const handleComposerSubmit = (event) => {
    event.preventDefault();
    submitComposer();
  };
  const handleComposerKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitComposer();
    }
  };
  const handleComposerDismiss = () => {
    if (!composerBusy) closeComposer();
  };
  commentToggleBtn?.addEventListener('click', handleToggleComment);
  commentDialog?.addEventListener('close', handleComposerClose);
  commentDialog?.addEventListener('cancel', handleComposerCancel);
  commentDialog?.addEventListener('click', handleComposerClick);
  commentForm?.addEventListener('submit', handleComposerSubmit);
  commentDialogBody?.addEventListener('keydown', handleComposerKeyDown);
  commentDialogClose?.addEventListener('click', handleComposerDismiss);
  commentCancelBtn?.addEventListener('click', handleComposerDismiss);
  zoomInBtn?.addEventListener('click', handleZoomIn);
  zoomOutBtn?.addEventListener('click', handleZoomOut);
  zoomResetBtn?.addEventListener('click', handleZoomReset);
  fitBtn?.addEventListener('click', handleFit);
  resetLayoutBtn?.addEventListener('click', handleResetLayout);
  saveRetryBtn?.addEventListener('click', handleRetrySave);
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('pointerdown', onDocumentPointerDown, true);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!active || !ready) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (!fitted || !touched) fitToContent();
    });
    resizeObserver.observe(stage);
  }

  applyViewport();

  return {
    update,
    showMessage,
    setActive,
    fit: fitToContent,
    resetLayout,
    getViewport: () => ({ ...viewport }),
    destroy() {
      if (navigatingTimer) clearTimeout(navigatingTimer);
      if (saveTimer) clearTimeout(saveTimer);
      if (savedClearTimer) clearTimeout(savedClearTimer);
      detachFrameDrag();
      if (resizeObserver) resizeObserver.disconnect();
      zoomInBtn?.removeEventListener('click', handleZoomIn);
      zoomOutBtn?.removeEventListener('click', handleZoomOut);
      zoomResetBtn?.removeEventListener('click', handleZoomReset);
      fitBtn?.removeEventListener('click', handleFit);
      resetLayoutBtn?.removeEventListener('click', handleResetLayout);
      saveRetryBtn?.removeEventListener('click', handleRetrySave);
      commentToggleBtn?.removeEventListener('click', handleToggleComment);
      commentDialog?.removeEventListener('close', handleComposerClose);
      commentDialog?.removeEventListener('cancel', handleComposerCancel);
      commentDialog?.removeEventListener('click', handleComposerClick);
      commentForm?.removeEventListener('submit', handleComposerSubmit);
      commentDialogBody?.removeEventListener('keydown', handleComposerKeyDown);
      commentDialogClose?.removeEventListener('click', handleComposerDismiss);
      commentCancelBtn?.removeEventListener('click', handleComposerDismiss);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('pointerdown', onDocumentPointerDown, true);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', endPointer);
      stage.removeEventListener('pointercancel', endPointer);
      stage.removeEventListener('wheel', onWheel);
    },
  };
}
