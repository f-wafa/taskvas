import { getProject, getProjects } from '/api.js';
import { buildBoard, buildFrameSlots, pluralize } from '/board.js';

const TABS = ['board', 'canvas', 'archive'];
const STORAGE_KEY = 'taskvas.project';

const state = {
  projects: [],
  slug: null,
  tab: 'board',
  detail: null,
  loading: false,
  error: null,
  requestSeq: 0,
};

const els = {
  projectSelect: document.getElementById('project-select'),
  tabButtons: [...document.querySelectorAll('.tab[data-tab]')],
  views: [...document.querySelectorAll('.view[data-view]')],
  globalError: document.getElementById('global-error'),
  warnings: document.getElementById('warnings'),
  projectHeader: document.getElementById('project-header'),
  boardEmpty: document.getElementById('board-empty'),
  board: document.getElementById('board'),
  sheetStrip: document.getElementById('sheet-strip'),
  canvasProject: document.getElementById('canvas-project'),
};

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'aria') {
      for (const [ariaKey, ariaValue] of Object.entries(value)) {
        node.setAttribute(`aria-${ariaKey}`, String(ariaValue));
      }
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

function readStoredProject() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeProject(slug) {
  try {
    localStorage.setItem(STORAGE_KEY, slug);
  } catch {
    // Storage can be disabled; selection just will not persist.
  }
}

function tabFromHash() {
  const raw = location.hash.replace(/^#\/?/, '').toLowerCase();
  return TABS.includes(raw) ? raw : 'board';
}

function setTab(tab, { updateHash = true, focus = false } = {}) {
  if (!TABS.includes(tab)) return;
  state.tab = tab;
  if (updateHash && location.hash !== `#${tab}`) {
    history.replaceState(null, '', `${location.pathname}${location.search}#${tab}`);
  }
  for (const button of els.tabButtons) {
    const active = button.dataset.tab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
    button.tabIndex = active ? 0 : -1;
    if (active && focus) button.focus();
  }
  for (const view of els.views) {
    view.hidden = view.dataset.view !== tab;
  }
}

function wireTabs() {
  for (const button of els.tabButtons) {
    button.addEventListener('click', () => setTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      const current = TABS.indexOf(button.dataset.tab);
      let next = null;
      if (event.key === 'ArrowRight') next = (current + 1) % TABS.length;
      else if (event.key === 'ArrowLeft') next = (current - 1 + TABS.length) % TABS.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = TABS.length - 1;
      if (next === null) return;
      event.preventDefault();
      setTab(TABS[next], { focus: true });
    });
  }
  window.addEventListener('hashchange', () => {
    const tab = tabFromHash();
    if (tab !== state.tab) setTab(tab, { updateHash: false });
  });
}

function wireProjectSelect() {
  els.projectSelect.addEventListener('change', () => {
    const slug = els.projectSelect.value;
    if (slug && slug !== state.slug) loadProject(slug);
  });
}

function populateProjectSelect() {
  els.projectSelect.replaceChildren();
  if (state.projects.length === 0) {
    els.projectSelect.append(h('option', { value: '' }, 'No projects'));
    els.projectSelect.disabled = true;
    return;
  }
  els.projectSelect.disabled = false;
  for (const project of state.projects) {
    const label =
      project.name && project.name !== project.slug
        ? `${project.name} (${project.slug})`
        : project.slug;
    const option = h('option', { value: project.slug }, label);
    if (project.slug === state.slug) option.selected = true;
    els.projectSelect.append(option);
  }
}

async function loadProjects() {
  state.error = null;
  state.loading = true;
  render();
  try {
    const projects = await getProjects();
    state.projects = Array.isArray(projects) ? projects : [];
    if (state.projects.length === 0) {
      state.slug = null;
      state.detail = null;
      state.loading = false;
      populateProjectSelect();
      render();
      return;
    }
    const stored = readStoredProject();
    const initial = state.projects.some((project) => project.slug === stored)
      ? stored
      : state.projects[0].slug;
    populateProjectSelect();
    await loadProject(initial);
  } catch (error) {
    state.projects = [];
    state.slug = null;
    state.detail = null;
    state.loading = false;
    state.error = error.message || 'Could not load projects.';
    populateProjectSelect();
    render();
  }
}

async function loadProject(slug) {
  const seq = (state.requestSeq += 1);
  state.slug = slug;
  state.detail = null;
  state.loading = true;
  state.error = null;
  storeProject(slug);
  if (els.projectSelect.value !== slug) els.projectSelect.value = slug;
  render();
  try {
    const detail = await getProject(slug);
    if (seq !== state.requestSeq) return;
    state.detail = detail;
    state.loading = false;
    render();
  } catch (error) {
    if (seq !== state.requestSeq) return;
    state.detail = null;
    state.loading = false;
    state.error = error.message || 'Could not load project.';
    render();
  }
}

function retry() {
  if (state.projects.length === 0) loadProjects();
  else if (state.slug) loadProject(state.slug);
  else loadProjects();
}

function renderWarnings(warnings) {
  els.warnings.replaceChildren();
  if (!warnings || warnings.length === 0) {
    els.warnings.hidden = true;
    return;
  }
  els.warnings.hidden = false;
  els.warnings.append(
    h(
      'div',
      { class: 'warnings-head' },
      h('span', { class: 'warning-icon', aria: { hidden: true } }, '!'),
      h('strong', {}, `Warnings (${warnings.length})`)
    ),
    h(
      'ul',
      { class: 'warnings-list' },
      ...warnings.map((warning) =>
        h(
          'li',
          {},
          h('code', {}, warning.file || 'unknown file'),
          h('span', { class: 'warning-sep' }, ' — '),
          warning.message || 'Unknown problem'
        )
      )
    )
  );
}

function renderColumn(column) {
  const cards = column.tasks.map(renderCard);
  return h(
    'section',
    { class: 'column', dataset: { status: column.id } },
    h(
      'header',
      { class: 'column-header' },
      h(
        'h2',
        { class: 'column-title' },
        h('span', { class: 'status-dot', dataset: { status: column.id }, aria: { hidden: true } }),
        column.label
      ),
      h('span', { class: 'count-badge', aria: { label: pluralize(column.tasks.length, 'task') } }, String(column.tasks.length))
    ),
    h(
      'div',
      { class: 'column-cards' },
      cards.length > 0 ? cards : h('p', { class: 'column-empty' }, 'No tasks')
    )
  );
}

function renderFrameStrip(task) {
  const { slots, overflow } = buildFrameSlots(task.prototypes, 3);
  const strip = h('div', { class: 'card-frames', aria: { hidden: 'true' } });
  for (const slot of slots) {
    const frame = h('div', {
      class: slot.prototype ? `frame wf-${slot.variant}` : 'frame is-blank',
    });
    frame.append(h('span', { class: 'frame-no' }, slot.prototype ? slot.label : '—'));
    if (slot.prototype) {
      frame.append(
        h('span', { class: 'wf-bar' }),
        h('span', { class: 'wf-block' }),
        h('span', { class: 'wf-accent' })
      );
    }
    if (overflow > 0 && slot.index === slots.length) {
      frame.append(h('span', { class: 'frame-more' }, `+${overflow}`));
    }
    strip.append(frame);
  }
  return strip;
}

function renderCard(task) {
  const tags = task.tags || [];
  const description = task.description || '';
  const count = task.prototypeCount || 0;
  return h(
    'article',
    {
      class: 'card',
      dataset: { taskId: task.id, status: task.status, priority: task.priority },
    },
    renderFrameStrip(task),
    h(
      'div',
      { class: 'card-body' },
      h(
        'div',
        { class: 'card-top' },
        h('h3', { class: 'card-title' }, task.title),
        h(
          'span',
          {
            class: `badge badge-priority priority-${task.priority}`,
            title: `Priority: ${task.priority}`,
          },
          task.priority
        )
      ),
      description
        ? h(
            'p',
            { class: 'card-desc' },
            description.length > 140 ? `${description.slice(0, 137)}…` : description
          )
        : null,
      h(
        'div',
        { class: 'card-meta' },
        h(
          'div',
          { class: 'tags' },
          ...tags.map((tag) => h('span', { class: 'tag' }, tag))
        ),
        h(
          'span',
          {
            class: `proto-count${count === 0 ? ' is-zero' : ''}`,
            title: pluralize(count, 'prototype'),
            aria: { label: pluralize(count, 'prototype') },
          },
          `${count} ${count === 1 ? 'frame' : 'frames'}`
        )
      ),
      h('div', { class: 'card-foot' }, h('span', { class: 'task-id' }, task.id))
    )
  );
}

function renderSheetStrip() {
  if (!els.sheetStrip) return;
  els.sheetStrip.replaceChildren();
  if (!state.detail || !state.detail.project) {
    els.sheetStrip.hidden = true;
    return;
  }
  const { project, tasks = [], prototypes = [], warnings = [] } = state.detail;
  const blocked = tasks.filter((task) => task.status === 'blocked').length;
  els.sheetStrip.hidden = false;
  append(els.sheetStrip, [
    h('span', {}, h('b', {}, String(tasks.length)), ` ${tasks.length === 1 ? 'task' : 'tasks'}`),
    h(
      'span',
      {},
      h('b', {}, String(prototypes.length)),
      ` ${prototypes.length === 1 ? 'prototype' : 'prototypes'}`
    ),
    h(
      'span',
      {},
      h('b', {}, String(prototypes.length * 3)),
      ` ${prototypes.length * 3 === 1 ? 'frame' : 'frames'}`
    ),
    blocked > 0
      ? h('span', { class: 'strip-warn' }, `${blocked} blocked`)
      : h('span', {}, '0 blocked'),
    warnings.length > 0
      ? h(
          'span',
          { class: 'strip-warn' },
          `${warnings.length} ${warnings.length === 1 ? 'warning' : 'warnings'}`
        )
      : null,
    h('span', { class: 'strip-right' }, `project ${project.slug}`),
  ]);
}

function renderBoardView() {
  els.globalError.replaceChildren();
  els.globalError.hidden = true;
  renderWarnings([]);
  els.projectHeader.replaceChildren();
  els.projectHeader.hidden = true;
  els.boardEmpty.replaceChildren();
  els.boardEmpty.hidden = true;
  els.board.replaceChildren();

  if (state.error) {
    els.globalError.hidden = false;
    els.globalError.append(
      h('span', { class: 'error-text' }, state.error),
      h('button', { type: 'button', class: 'btn btn-ghost', onClick: retry }, 'Retry')
    );
    return;
  }

  if (state.loading && !state.detail) {
    els.board.append(h('div', { class: 'loading-panel', role: 'status' }, 'Loading project…'));
    return;
  }

  if (state.projects.length === 0) {
    els.boardEmpty.hidden = false;
    els.boardEmpty.append(
      h('p', { class: 'eyebrow' }, 'Board'),
      h('h2', {}, 'No projects yet'),
      h(
        'p',
        {},
        'Link a folder to a hub project to get started: ',
        h('code', {}, 'taskvas project link <slug> .')
      )
    );
    return;
  }

  if (!state.detail) return;

  const { project, tasks = [], prototypes = [], warnings = [] } = state.detail;
  renderWarnings(warnings);

  els.projectHeader.hidden = false;
  append(els.projectHeader, [
    h(
      'div',
      { class: 'project-title-row' },
      h('h1', { class: 'project-name' }, project.name || project.slug),
      h('span', { class: 'slug-pill' }, project.slug)
    ),
    project.description ? h('p', { class: 'project-desc' }, project.description) : null,
  ]);

  if (tasks.length === 0) {
    els.boardEmpty.hidden = false;
    els.boardEmpty.append(
      h('h2', {}, 'No tasks yet'),
      h('p', {}, 'Create the first task with ', h('code', {}, 'taskvas task add "<title>"'), '.')
    );
  }

  const columns = buildBoard(tasks, prototypes);
  const board = h('div', { class: 'board' });
  for (const column of columns) board.append(renderColumn(column));
  els.board.append(board);
}

function renderPlaceholder() {
  if (!els.canvasProject) return;
  if (state.detail && state.detail.project) {
    const { name, slug } = state.detail.project;
    els.canvasProject.textContent = `Project: ${name && name !== slug ? `${name} (${slug})` : slug}`;
  } else {
    els.canvasProject.textContent = '';
  }
}

function render() {
  renderBoardView();
  renderSheetStrip();
  renderPlaceholder();
}

function init() {
  wireTabs();
  wireProjectSelect();
  setTab(tabFromHash(), { updateHash: false });
  loadProjects();
}

init();
