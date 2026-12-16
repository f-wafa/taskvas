export const FRAME_PRESETS = [
  { name: 'desktop', label: 'Desktop', width: 1440, height: 900 },
  { name: 'tablet', label: 'Tablet', width: 768, height: 1024 },
  { name: 'mobile', label: 'Mobile', width: 390, height: 844 },
];

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 1.2;
export const FIT_PADDING = 56;
export const PROTOTYPE_GAP = 240;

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

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildGrid() {
  const grid = document.createElementNS(SVG_NS, 'svg');
  grid.setAttribute('class', 'canvas-grid');
  grid.setAttribute('aria-hidden', 'true');
  grid.setAttribute('width', '24000');
  grid.setAttribute('height', '24000');
  grid.setAttribute('viewBox', '-12000 -12000 24000 24000');
  const defs = document.createElementNS(SVG_NS, 'defs');
  const pattern = document.createElementNS(SVG_NS, 'pattern');
  pattern.setAttribute('id', 'canvas-grid-pattern');
  pattern.setAttribute('width', '240');
  pattern.setAttribute('height', '240');
  pattern.setAttribute('patternUnits', 'userSpaceOnUse');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M 240 0 L 0 0 0 240');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#1c1c20');
  path.setAttribute('stroke-width', '2');
  pattern.append(path);
  defs.append(pattern);
  const rect = document.createElementNS(SVG_NS, 'rect');
  rect.setAttribute('x', '-12000');
  rect.setAttribute('y', '-12000');
  rect.setAttribute('width', '24000');
  rect.setAttribute('height', '24000');
  rect.setAttribute('fill', 'url(#canvas-grid-pattern)');
  grid.append(defs, rect);
  return grid;
}

export function createCanvasView(root, { onRefresh } = {}) {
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
  const messageEl = root.querySelector('#canvas-message');
  const hintEl = root.querySelector('#canvas-hint');
  if (!stage || !world) return null;

  let slug = null;
  let layouts = [];
  let viewport = { x: 0, y: 0, zoom: 1 };
  let active = false;
  let fitted = false;
  let touched = false;
  let projectKey = '';
  let navigatingTimer = null;
  let drag = null;
  let pinch = null;
  let spaceDown = false;
  const pointers = new Map();
  const frameEls = new Map();

  function applyViewport() {
    world.style.transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`;
    world.style.setProperty('--inv-zoom', String(1 / viewport.zoom));
    world.style.setProperty('--canvas-zoom', String(viewport.zoom));
    if (zoomResetBtn) {
      const text = formatZoom(viewport.zoom);
      zoomResetBtn.textContent = text;
      zoomResetBtn.setAttribute('aria-label', `Zoom ${text}. Reset to 100%`);
    }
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
      if (!drag && !pinch) stage.classList.remove('is-navigating');
    }, 140);
  }

  function fitToContent() {
    const bounds = layoutBounds(layouts);
    if (!active || !bounds) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const padding = rect.width < 700 ? 28 : FIT_PADDING;
    viewport = fitBounds(bounds, { width: rect.width, height: rect.height }, padding);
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
  }

  function renderWorld() {
    world.replaceChildren();
    frameEls.clear();
    if (layouts.length === 0) return;
    world.append(buildGrid());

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

        const label = document.createElement('div');
        label.className = 'canvas-frame-label';
        label.title = `${prototype.id} — ${frame.label} (${frame.source})`;
        const idSpan = document.createElement('span');
        idSpan.className = 'frame-label-id';
        idSpan.textContent = prototype.id;
        const viewSpan = document.createElement('span');
        viewSpan.className = 'frame-label-view';
        viewSpan.textContent = frame.label;
        const sourceSpan = document.createElement('span');
        sourceSpan.className = `frame-label-src${frame.source === 'mobile.html' ? ' is-mobile-source' : ''}`;
        sourceSpan.textContent = frame.source;
        label.append(idSpan, viewSpan, sourceSpan);

        const view = document.createElement('div');
        view.className = 'canvas-frame-view';
        const iframe = document.createElement('iframe');
        iframe.src = frameUrl(slug, prototype, frame.name);
        iframe.title = `${prototype.id} ${frame.label} (${frame.source})`;
        iframe.width = String(frame.width);
        iframe.height = String(frame.height);
        iframe.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-popups');
        iframe.setAttribute('loading', 'lazy');
        iframe.setAttribute('tabindex', '-1');
        view.append(iframe);

        frameEl.append(label, view);
        world.append(frameEl);
        frameEls.set(`${prototype.id}/${frame.name}`, frameEl);
      }
    }
  }

  function showMessage(spec = {}) {
    slug = null;
    layouts = [];
    projectKey = '';
    frameEls.clear();
    world.replaceChildren();
    if (toolbar) toolbar.hidden = true;
    if (hintEl) hintEl.hidden = true;
    stage.classList.remove('is-navigating', 'is-panning', 'is-space');
    fitted = false;
    touched = false;
    if (!messageEl) return;
    messageEl.replaceChildren();
    messageEl.hidden = false;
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
      button.addEventListener('click', () => {
        if (spec.onAction) spec.onAction();
        else if (onRefresh) onRefresh();
      });
      panel.append(button);
    }
    messageEl.append(panel);
  }

  function update(data = {}) {
    slug = data.slug;
    const prototypes = Array.isArray(data.prototypes) ? data.prototypes : [];
    layouts = resolveLayout(prototypes, data.canvas);
    if (messageEl) {
      messageEl.hidden = true;
      messageEl.replaceChildren();
    }
    if (toolbar) toolbar.hidden = false;
    if (hintEl) hintEl.hidden = false;

    if (projectLabel) {
      const name =
        (data.project && (data.project.name || data.project.slug)) || data.slug || '';
      projectLabel.textContent = name;
    }
    if (metaLabel) {
      const count = prototypes.length;
      metaLabel.textContent = `${count} ${count === 1 ? 'prototype' : 'prototypes'} · ${count * 3} frames`;
    }

    const key = `${slug}|${prototypes
      .map((prototype) => `${prototype.id}:${prototype.hasMobile ? 1 : 0}`)
      .join(',')}`;
    if (key !== projectKey) {
      projectKey = key;
      fitted = false;
      touched = false;
      viewport = { x: 0, y: 0, zoom: 1 };
      renderWorld();
    } else {
      syncFramePositions();
    }
    applyViewport();

    if (active) {
      if (!fitted) {
        requestAnimationFrame(() => {
          if (active && !fitted) fitToContent();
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
      if (!fitted) {
        requestAnimationFrame(() => {
          if (active && !fitted) fitToContent();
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
    }
  }

  function stagePoint(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function zoomBy(factor, point) {
    if (!layouts.length) return;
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
    if (!layouts.length) return;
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

  function onPointerDown(event) {
    if (!active || layouts.length === 0) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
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
    if (!active || layouts.length === 0) return;
    event.preventDefault();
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
    if (!active || layouts.length === 0) return;
    if (isTypingTarget(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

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
    stage.classList.remove('is-space', 'is-panning', 'is-navigating');
  }

  const handleZoomIn = () => zoomBy(ZOOM_STEP);
  const handleZoomOut = () => zoomBy(1 / ZOOM_STEP);
  const handleZoomReset = () => resetZoom();
  const handleFit = () => fitToContent();
  zoomInBtn?.addEventListener('click', handleZoomIn);
  zoomOutBtn?.addEventListener('click', handleZoomOut);
  zoomResetBtn?.addEventListener('click', handleZoomReset);
  fitBtn?.addEventListener('click', handleFit);
  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!active) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (layouts.length > 0 && (!fitted || !touched)) fitToContent();
    });
    resizeObserver.observe(stage);
  }

  applyViewport();

  return {
    update,
    showMessage,
    setActive,
    fit: fitToContent,
    getViewport: () => ({ ...viewport }),
    destroy() {
      if (navigatingTimer) clearTimeout(navigatingTimer);
      if (resizeObserver) resizeObserver.disconnect();
      zoomInBtn?.removeEventListener('click', handleZoomIn);
      zoomOutBtn?.removeEventListener('click', handleZoomOut);
      zoomResetBtn?.removeEventListener('click', handleZoomReset);
      fitBtn?.removeEventListener('click', handleFit);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', endPointer);
      stage.removeEventListener('pointercancel', endPointer);
      stage.removeEventListener('wheel', onWheel);
    },
  };
}
