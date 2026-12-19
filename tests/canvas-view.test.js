import assert from 'node:assert/strict';
import test from 'node:test';
import { createCanvasView } from '../web/canvas.js';

class FakeClassList {
  constructor() {
    this.tokens = new Set();
  }

  add(...names) {
    for (const name of names) this.tokens.add(name);
  }

  remove(...names) {
    for (const name of names) this.tokens.delete(name);
  }

  toggle(name, force) {
    const next = force === undefined ? !this.tokens.has(name) : Boolean(force);
    if (next) this.tokens.add(name);
    else this.tokens.delete(name);
    return next;
  }

  contains(name) {
    return this.tokens.has(name);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.parent = null;
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.classList = new FakeClassList();
    this.style = {
      setProperty(name, value) {
        this[name] = value;
      },
    };
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
  }

  set className(value) {
    this.classList.tokens = new Set(String(value).split(/\s+/).filter(Boolean));
  }

  get className() {
    return [...this.classList.tokens].join(' ');
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
    if (name === 'id') this.id = String(value);
    if (name === 'class') this.className = String(value);
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  append(...nodes) {
    for (const node of nodes) {
      if (node instanceof FakeElement) {
        node.parent = this;
        this.children.push(node);
      } else if (node !== null && node !== undefined) {
        this.children.push({ text: String(node), parent: this });
      }
    }
  }

  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }

  addEventListener(type, listener) {
    const list = this.listeners.get(type) || [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  removeEventListener(type, listener) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(
      type,
      list.filter((item) => item !== listener)
    );
  }

  matches(selector) {
    return selector.split(',').some((part) => this.matchesSingle(part.trim()));
  }

  matchesSingle(selector) {
    if (!selector) return false;
    const attr = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector);
    if (attr) {
      const value = this.getAttribute(attr[1]);
      return attr[2] === undefined ? value !== null : value === attr[2];
    }
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }

  closest(selector) {
    let current = this;
    while (current) {
      if (current instanceof FakeElement && current.matches(selector)) return current;
      current = current.parent;
    }
    return null;
  }

  querySelector(selector) {
    for (const child of this.children) {
      if (!(child instanceof FakeElement)) continue;
      if (child.matches(selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return null;
  }

  focus() {}

  getBoundingClientRect() {
    return { width: 1200, height: 800, left: 0, top: 0 };
  }
}

function createEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      const list = listeners.get(type) || [];
      list.push(listener);
      listeners.set(type, list);
    },
    removeEventListener(type, listener) {
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter((item) => item !== listener)
      );
    },
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) || []) {
        listener({
          target: null,
          preventDefault() {},
          stopPropagation() {},
          ...event,
        });
      }
    },
  };
}

function setupCanvas(t, onSaveCanvas) {
  const original = {
    Element: globalThis.Element,
    document: globalThis.document,
    window: globalThis.window,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    ResizeObserver: globalThis.ResizeObserver,
  };
  const fakeWindow = createEventTarget();
  const fakeDocument = {
    body: new FakeElement('body'),
    createElement: (tagName) => new FakeElement(tagName),
    addEventListener: fakeWindow.addEventListener,
    removeEventListener: fakeWindow.removeEventListener,
  };
  globalThis.Element = FakeElement;
  globalThis.window = fakeWindow;
  globalThis.document = fakeDocument;
  globalThis.requestAnimationFrame = (callback) => {
    callback();
    return 1;
  };
  globalThis.ResizeObserver = undefined;

  const root = new FakeElement('div');
  for (const id of [
    'canvas-stage',
    'canvas-world',
    'canvas-toolbar',
    'canvas-project',
    'canvas-meta',
    'canvas-zoom-reset',
    'canvas-zoom-in',
    'canvas-zoom-out',
    'canvas-fit',
    'canvas-reset-layout',
    'canvas-save',
    'canvas-save-retry',
    'canvas-message',
    'canvas-hint',
  ]) {
    const element = new FakeElement('div');
    element.setAttribute('id', id);
    root.append(element);
  }

  const view = createCanvasView(root, { onSaveCanvas });
  t.after(() => view.destroy());
  t.after(() => {
    Object.assign(globalThis, original);
  });
  return { view, window: fakeWindow };
}

const PROTOTYPE = {
  id: 'T-0001/login-v1',
  taskId: 'T-0001',
  slug: 'login-v1',
  hasMobile: true,
  mobileSource: 'mobile.html',
};

function canvasWithDesktop(x, y) {
  return {
    version: 1,
    prototypes: {
      [PROTOTYPE.id]: {
        frames: {
          desktop: { x, y },
          tablet: { x: 1600, y: 0 },
          mobile: { x: 2440, y: 0 },
        },
      },
    },
  };
}

function projectPayload(slug, canvas) {
  return {
    slug,
    project: { slug, name: slug },
    prototypes: [PROTOTYPE],
    canvas,
    warnings: [],
  };
}

test('canvas flushes pending layout changes with keepalive on pagehide', async (t) => {
  const calls = [];
  const { view, window } = setupCanvas(t, async (slug, canvas, options) => {
    calls.push({ slug, canvas, options });
    return canvas;
  });
  view.setActive(true);
  view.update(projectPayload('demo', canvasWithDesktop(50, 60)));
  view.resetLayout();
  assert.equal(calls.length, 0);

  window.dispatch('pagehide');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].slug, 'demo');
  assert.equal(calls[0].options.keepalive, true);
  assert.deepEqual(calls[0].canvas.prototypes[PROTOTYPE.id].frames.desktop, { x: 0, y: 0 });
});

test('canvas flushes before switching projects and still loads the new project canvas', async (t) => {
  const calls = [];
  const pendingResolvers = [];
  const { view, window } = setupCanvas(t, (slug, canvas, options) => {
    calls.push({ slug, canvas, options });
    return new Promise((resolve) => {
      pendingResolvers.push(() => resolve(canvas));
    });
  });
  view.setActive(true);
  view.update(projectPayload('alpha', canvasWithDesktop(50, 60)));
  view.resetLayout();

  view.showMessage({ eyebrow: 'Canvas', title: 'Loading project…' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].slug, 'alpha');
  assert.equal(calls[0].options, undefined);
  assert.deepEqual(calls[0].canvas.prototypes[PROTOTYPE.id].frames.desktop, { x: 0, y: 0 });

  view.update(projectPayload('beta', canvasWithDesktop(123, 456)));
  view.resetLayout();
  window.dispatch('pagehide');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].slug, 'beta');
  assert.equal(calls[1].options.keepalive, true);
  assert.deepEqual(calls[1].canvas.prototypes[PROTOTYPE.id].frames.desktop, { x: 0, y: 0 });

  for (const resolve of pendingResolvers) resolve();
  await Promise.resolve();
  await Promise.resolve();
});
