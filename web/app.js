import {
  createComment,
  createTask,
  deleteComment,
  deleteTask,
  getArchives,
  getComments,
  getProject,
  getProjects,
  restoreArchive,
  saveCanvas,
  updateComment,
  updateTask,
} from '/api.js';
import { archiveDownloadUrl, formatArchiveDate, formatBytes, sortArchives } from '/archive.js';
import { buildBoard, buildFrameSlots, pluralize } from '/board.js';
import { createCanvasView } from '/canvas.js';
import { FRAME_COUNT } from '/frame-presets.js';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  nextTheme,
  normalizeTheme,
  resolveTheme,
} from '/theme.js';
import {
  buildCreatePayload,
  buildUpdatePayload,
  taskFormValues,
  validateTaskForm,
} from '/task-form.js';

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
  editor: null,
  mutating: false,
  archives: [],
  archivesLoaded: false,
  archivesLoading: false,
  archivesError: null,
  archiveWarnings: [],
  archiveConfirm: null,
  archiveBusy: null,
  archiveErrors: {},
  archiveNotice: null,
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
  taskDialog: document.getElementById('task-dialog'),
  taskForm: document.getElementById('task-form'),
  taskDialogKicker: document.getElementById('task-dialog-kicker'),
  taskDialogTitle: document.getElementById('task-dialog-title'),
  taskDialogError: document.getElementById('task-dialog-error'),
  taskDialogClose: document.getElementById('task-dialog-close'),
  taskTitle: document.getElementById('task-title'),
  taskTitleError: document.getElementById('task-title-error'),
  taskDescription: document.getElementById('task-description'),
  taskStatusField: document.getElementById('task-status-field'),
  taskStatus: document.getElementById('task-status'),
  taskPriority: document.getElementById('task-priority'),
  taskTags: document.getElementById('task-tags'),
  taskTagsError: document.getElementById('task-tags-error'),
  taskDeleteConfirm: document.getElementById('task-delete-confirm'),
  taskDeleteId: document.getElementById('task-delete-id'),
  taskDeleteBtn: document.getElementById('task-delete-btn'),
  taskDeleteCancel: document.getElementById('task-delete-cancel'),
  taskDeleteConfirmBtn: document.getElementById('task-delete-confirm-btn'),
  taskDialogFoot: document.getElementById('task-dialog-foot'),
  taskCancelBtn: document.getElementById('task-cancel-btn'),
  taskSubmitBtn: document.getElementById('task-submit-btn'),
  archiveSummary: document.getElementById('archive-summary'),
  archiveRefresh: document.getElementById('archive-refresh'),
  archiveNotice: document.getElementById('archive-notice'),
  archiveWarnings: document.getElementById('archive-warnings'),
  archiveError: document.getElementById('archive-error'),
  archiveEmpty: document.getElementById('archive-empty'),
  archiveList: document.getElementById('archive-list'),
  themeToggle: document.getElementById('theme-toggle'),
  themeColorMeta: document.querySelector('meta[name="theme-color"]'),
};

const canvasView = createCanvasView(document.getElementById('view-canvas'), {
  onRefresh: () => refreshProject(),
  onSaveCanvas: async (slug, canvas, options) => {
    const saved = await saveCanvas(slug, canvas, options);
    if (state.detail && state.detail.project && state.detail.project.slug === slug) {
      state.detail.canvas = saved;
    }
    return saved;
  },
  onLoadComments: (slug) => getComments(slug),
  onCreateComment: (slug, input) => createComment(slug, input),
  onUpdateComment: (slug, id, patch) => updateComment(slug, id, patch),
  onDeleteComment: (slug, id) => deleteComment(slug, id),
});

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

const themeMedia = window.matchMedia
  ? window.matchMedia('(prefers-color-scheme: light)')
  : null;

function readStoredTheme() {
  try {
    return normalizeTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return null;
  }
}

function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be disabled; the theme just will not persist.
  }
}

function currentTheme() {
  return (
    normalizeTheme(document.documentElement.dataset.theme) ||
    resolveTheme(null, Boolean(themeMedia && themeMedia.matches))
  );
}

function renderThemeToggle(theme) {
  if (!els.themeToggle) return;
  const next = nextTheme(theme);
  const action = `Switch to ${next} mode`;
  els.themeToggle.setAttribute('aria-label', action);
  els.themeToggle.title = action;
}

function setTheme(theme, { persist = true } = {}) {
  const resolved = applyTheme(theme, { meta: els.themeColorMeta });
  renderThemeToggle(resolved);
  if (persist) storeTheme(resolved);
  return resolved;
}

function wireTheme() {
  setTheme(currentTheme(), { persist: false });
  if (els.themeToggle) {
    els.themeToggle.addEventListener('click', () => {
      setTheme(nextTheme(currentTheme()));
    });
  }
  if (themeMedia) {
    const onSchemeChange = (event) => {
      if (readStoredTheme()) return;
      setTheme(resolveTheme(null, event.matches), { persist: false });
    };
    if (typeof themeMedia.addEventListener === 'function') {
      themeMedia.addEventListener('change', onSchemeChange);
    } else if (typeof themeMedia.addListener === 'function') {
      themeMedia.addListener(onSchemeChange);
    }
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    setTheme(resolveTheme(event.newValue, Boolean(themeMedia && themeMedia.matches)), {
      persist: false,
    });
  });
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
  if (canvasView) canvasView.setActive(tab === 'canvas');
  if (tab === 'archive' && !state.archivesLoaded && !state.archivesLoading) loadArchives();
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
  const sameProject =
    state.slug === slug && state.detail && state.detail.project && state.detail.project.slug === slug;
  state.slug = slug;
  if (!sameProject) state.detail = null;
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

function setDialogError(message) {
  if (!els.taskDialogError) return;
  if (!message) {
    els.taskDialogError.hidden = true;
    els.taskDialogError.textContent = '';
    return;
  }
  els.taskDialogError.hidden = false;
  els.taskDialogError.textContent = message;
}

function clearFieldErrors() {
  els.taskTitle.removeAttribute('aria-invalid');
  els.taskTags.removeAttribute('aria-invalid');
  for (const errorEl of [els.taskTitleError, els.taskTagsError]) {
    if (!errorEl) continue;
    errorEl.hidden = true;
    errorEl.textContent = '';
  }
}

function showFieldErrors(errors) {
  clearFieldErrors();
  const messages = [];
  if (errors.title) {
    els.taskTitleError.hidden = false;
    els.taskTitleError.textContent = errors.title;
    els.taskTitle.setAttribute('aria-invalid', 'true');
  }
  if (errors.tags) {
    els.taskTagsError.hidden = false;
    els.taskTagsError.textContent = errors.tags;
    els.taskTags.setAttribute('aria-invalid', 'true');
  }
  for (const key of ['description', 'priority', 'status']) {
    if (errors[key]) messages.push(errors[key]);
  }
  if (messages.length > 0) setDialogError(messages.join(' '));
}

function readTaskForm() {
  return {
    title: els.taskTitle.value,
    description: els.taskDescription.value,
    status: els.taskStatus.value,
    priority: els.taskPriority.value,
    tags: els.taskTags.value,
  };
}

function resetDeleteConfirm() {
  els.taskDeleteConfirm.hidden = true;
  els.taskDialogFoot.hidden = false;
  els.taskDeleteBtn.hidden = !(state.editor && state.editor.mode === 'edit');
}

function openTaskDialog(mode, task = null) {
  if (!els.taskDialog || !els.taskForm) return;
  state.editor = { mode, task };
  const values = taskFormValues(task || {});
  els.taskDialogKicker.textContent = mode === 'edit' && task ? task.id : 'Board';
  els.taskDialogTitle.textContent = mode === 'edit' ? 'Task detail' : 'New task';
  els.taskTitle.value = values.title;
  els.taskDescription.value = values.description;
  els.taskStatus.value = values.status;
  els.taskPriority.value = values.priority;
  els.taskTags.value = values.tags;
  els.taskStatusField.hidden = mode !== 'edit';
  els.taskDeleteId.textContent = mode === 'edit' && task ? task.id : '';
  els.taskSubmitBtn.textContent = mode === 'edit' ? 'Save changes' : 'Add task';
  els.taskDeleteBtn.disabled = false;
  els.taskSubmitBtn.disabled = false;
  els.taskDeleteConfirmBtn.textContent = 'Delete permanently';
  resetDeleteConfirm();
  clearFieldErrors();
  setDialogError(null);
  els.taskDialog.showModal();
  document.body.classList.add('dialog-open');
  els.taskTitle.focus();
}

function openCreateDialog() {
  openTaskDialog('create');
}

function openEditDialog(task) {
  openTaskDialog('edit', task);
}

function closeTaskDialog() {
  if (els.taskDialog && els.taskDialog.open) els.taskDialog.close();
}

function setSubmitBusy(busy) {
  state.mutating = busy;
  for (const control of [
    els.taskSubmitBtn,
    els.taskCancelBtn,
    els.taskDialogClose,
    els.taskDeleteBtn,
    els.taskDeleteConfirmBtn,
    els.taskDeleteCancel,
  ]) {
    if (control) control.disabled = busy;
  }
}

async function reloadProject() {
  const slug = state.slug;
  if (!slug) return;
  try {
    const detail = await getProject(slug);
    if (slug !== state.slug) return;
    state.detail = detail;
    state.error = null;
    state.loading = false;
    render();
  } catch (error) {
    if (slug !== state.slug) return;
    state.error = error.message || 'Could not load project.';
    render();
  }
}

function refreshProject() {
  return reloadProject();
}

async function submitTaskForm(event) {
  event.preventDefault();
  if (state.mutating || !state.editor) return;
  const mode = state.editor.mode;
  const values = readTaskForm();
  const result = validateTaskForm(values, { requireStatus: mode === 'edit' });
  clearFieldErrors();
  setDialogError(null);
  if (!result.valid) {
    showFieldErrors(result.errors);
    if (result.errors.title) els.taskTitle.focus();
    else if (result.errors.tags) els.taskTags.focus();
    return;
  }
  const slug = state.slug;
  if (!slug) return;
  const originalLabel = els.taskSubmitBtn.textContent;
  setSubmitBusy(true);
  els.taskSubmitBtn.textContent = 'Saving…';
  try {
    if (mode === 'create') {
      await createTask(slug, buildCreatePayload(values));
    } else {
      await updateTask(slug, state.editor.task.id, buildUpdatePayload(values));
    }
    setSubmitBusy(false);
    els.taskSubmitBtn.textContent = originalLabel;
    closeTaskDialog();
    await reloadProject();
  } catch (error) {
    setSubmitBusy(false);
    els.taskSubmitBtn.textContent = originalLabel;
    setDialogError(error.message || 'Could not save the task.');
  }
}

function showDeleteConfirm() {
  if (!state.editor || state.editor.mode !== 'edit' || state.mutating) return;
  setDialogError(null);
  els.taskDeleteConfirm.hidden = false;
  els.taskDialogFoot.hidden = true;
  els.taskDeleteCancel.focus();
}

function hideDeleteConfirm() {
  resetDeleteConfirm();
  els.taskDeleteBtn.focus();
}

async function confirmDeleteTask() {
  if (!state.editor || state.editor.mode !== 'edit' || state.mutating) return;
  const slug = state.slug;
  if (!slug) return;
  const originalLabel = els.taskDeleteConfirmBtn.textContent;
  setDialogError(null);
  setSubmitBusy(true);
  els.taskDeleteConfirmBtn.textContent = 'Deleting…';
  try {
    await deleteTask(slug, state.editor.task.id);
    setSubmitBusy(false);
    els.taskDeleteConfirmBtn.textContent = originalLabel;
    closeTaskDialog();
    await reloadProject();
  } catch (error) {
    setSubmitBusy(false);
    els.taskDeleteConfirmBtn.textContent = originalLabel;
    setDialogError(error.message || 'Could not delete the task.');
  }
}

function wireTaskDialog() {
  if (!els.taskDialog || !els.taskForm) return;
  els.taskForm.addEventListener('submit', submitTaskForm);
  els.taskDialogClose.addEventListener('click', closeTaskDialog);
  els.taskCancelBtn.addEventListener('click', closeTaskDialog);
  els.taskDeleteBtn.addEventListener('click', showDeleteConfirm);
  els.taskDeleteCancel.addEventListener('click', hideDeleteConfirm);
  els.taskDeleteConfirmBtn.addEventListener('click', confirmDeleteTask);
  els.taskDialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    state.editor = null;
  });
  els.taskDialog.addEventListener('cancel', (event) => {
    if (state.mutating) {
      event.preventDefault();
      return;
    }
    if (els.taskDeleteConfirm && !els.taskDeleteConfirm.hidden) {
      event.preventDefault();
      hideDeleteConfirm();
    }
  });
  els.taskDialog.addEventListener('click', (event) => {
    if (event.target === els.taskDialog && !state.mutating) closeTaskDialog();
  });
}

function renderWarningsInto(el, warnings) {
  if (!el) return;
  el.replaceChildren();
  if (!warnings || warnings.length === 0) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.append(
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

function renderWarnings(warnings) {
  renderWarningsInto(els.warnings, warnings);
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
  const { slots, overflow } = buildFrameSlots(task.prototypes, FRAME_COUNT);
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
  const frameLabel = pluralize(count * FRAME_COUNT, 'frame');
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
            title: frameLabel,
            aria: { label: frameLabel },
          },
          frameLabel
        )
      ),
      h('div', { class: 'card-foot' }, h('span', { class: 'task-id' }, task.id))
    ),
    h('button', {
      type: 'button',
      class: 'card-open',
      aria: { label: `Open task: ${task.title}` },
      onClick: () => openEditDialog(task),
    })
  );
}

function pluralUnit(count, singular, plural) {
  const label = pluralize(count, singular, plural);
  return label.slice(label.indexOf(' ') + 1);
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
  const frameCount = prototypes.length * FRAME_COUNT;
  els.sheetStrip.hidden = false;
  append(els.sheetStrip, [
    h(
      'span',
      {},
      h('b', {}, String(tasks.length)),
      ` ${pluralUnit(tasks.length, 'task')}`
    ),
    h(
      'span',
      {},
      h('b', {}, String(prototypes.length)),
      ` ${pluralUnit(prototypes.length, 'prototype')}`
    ),
    h(
      'span',
      {},
      h('b', {}, String(frameCount)),
      ` ${pluralUnit(frameCount, 'frame')}`
    ),
    blocked > 0
      ? h('span', { class: 'strip-warn' }, `${blocked} blocked`)
      : h('span', {}, '0 blocked'),
    warnings.length > 0
      ? h('span', { class: 'strip-warn' }, `${warnings.length} ${pluralUnit(warnings.length, 'warning')}`)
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
    h('p', { class: 'eyebrow' }, 'Board / Project sheet'),
    h(
      'div',
      { class: 'project-head' },
      h(
        'div',
        { class: 'project-head-text' },
        h(
          'div',
          { class: 'project-title-row' },
          h('h1', { class: 'project-name' }, project.name || project.slug),
          h('span', { class: 'slug-pill' }, project.slug)
        ),
        project.description ? h('p', { class: 'project-desc' }, project.description) : null
      ),
      h(
        'div',
        { class: 'project-actions' },
        h('button', { type: 'button', class: 'btn', onClick: refreshProject }, 'Refresh'),
        h(
          'button',
          { type: 'button', class: 'btn btn-primary', onClick: openCreateDialog },
          'New task'
        )
      )
    ),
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

function renderCanvasView() {
  if (!canvasView) return;
  if (state.error) {
    canvasView.showMessage({
      eyebrow: 'Canvas',
      title: "Couldn't open the canvas",
      body: state.error,
      actionLabel: 'Retry',
      onAction: retry,
    });
    return;
  }
  if (state.loading && !state.detail) {
    canvasView.showMessage({ eyebrow: 'Canvas', title: 'Loading project…' });
    return;
  }
  if (state.projects.length === 0) {
    canvasView.showMessage({
      eyebrow: 'Canvas',
      title: 'No projects yet',
      body: 'Link a folder to a hub project to see its prototypes here:',
      code: 'taskvas project link <slug> .',
    });
    return;
  }
  if (!state.detail) {
    canvasView.showMessage({ eyebrow: 'Canvas', title: 'Loading project…' });
    return;
  }
  const { project, prototypes = [], canvas, warnings = [] } = state.detail;
  canvasView.update({ slug: project.slug, project, prototypes, canvas, warnings });
}

async function loadArchives() {
  if (state.archivesLoading) return;
  state.archivesLoading = true;
  state.archivesError = null;
  state.archiveWarnings = [];
  state.archiveConfirm = null;
  state.archiveErrors = {};
  renderArchiveView();
  try {
    const data = await getArchives();
    const archives = Array.isArray(data) ? data : data && Array.isArray(data.archives) ? data.archives : [];
    const warnings = data && Array.isArray(data.warnings) ? data.warnings : [];
    state.archives = sortArchives(archives);
    state.archiveWarnings = warnings;
    state.archivesLoaded = true;
  } catch (error) {
    state.archivesError = error.message || 'Could not load archives.';
  } finally {
    state.archivesLoading = false;
    renderArchiveView();
  }
}

function beginArchiveRestore(file) {
  if (state.archiveBusy) return;
  state.archiveConfirm = file;
  const next = { ...state.archiveErrors };
  delete next[file];
  state.archiveErrors = next;
  renderArchiveView();
  const confirmButton = els.archiveList.querySelector('[data-archive-confirm]');
  if (confirmButton) confirmButton.focus();
}

function cancelArchiveRestore(file) {
  if (state.archiveBusy) return;
  state.archiveConfirm = null;
  const next = { ...state.archiveErrors };
  delete next[file];
  state.archiveErrors = next;
  renderArchiveView();
  const buttons = [...els.archiveList.querySelectorAll('[data-archive-restore]')];
  const target = buttons.find((button) => button.dataset.archiveRestore === file);
  if (target) target.focus();
}

async function refreshAfterRestore(slug) {
  try {
    const projects = await getProjects();
    if (Array.isArray(projects)) state.projects = projects;
    if (state.projects.some((project) => project.slug === slug)) populateProjectSelect();
  } catch {
    // The restore succeeded; keep the existing project list when refresh fails.
  }
  await loadProject(slug);
}

async function confirmArchiveRestore(file) {
  if (state.archiveBusy) return;
  const archive = state.archives.find((item) => item.file === file);
  if (!archive) return;
  state.archiveBusy = file;
  const next = { ...state.archiveErrors };
  delete next[file];
  state.archiveErrors = next;
  renderArchiveView();
  try {
    const result = await restoreArchive(file);
    state.archiveBusy = null;
    state.archiveConfirm = null;
    state.archiveNotice = {
      slug: result.slug,
      name: (result.manifest && result.manifest.name) || result.slug,
      warning:
        result.snapshot && result.snapshot.ok === false
          ? `Hub snapshot failed: ${result.snapshot.error || 'unknown error'}.`
          : null,
    };
    await refreshAfterRestore(result.slug);
    await loadArchives();
    render();
    const openButton = els.archiveNotice.querySelector('button');
    if (openButton) openButton.focus();
  } catch (error) {
    state.archiveBusy = null;
    state.archiveConfirm = null;
    state.archiveErrors = {
      ...state.archiveErrors,
      [file]: error.message || 'Could not restore the archive.',
    };
    renderArchiveView();
    const buttons = [...els.archiveList.querySelectorAll('[data-archive-restore]')];
    const target = buttons.find((button) => button.dataset.archiveRestore === file);
    if (target) target.focus();
  }
}

function renderArchiveItem(archive) {
  const file = archive.file || '';
  const name = archive.name || archive.slug || 'Untitled project';
  const confirms = state.archiveConfirm === file;
  const busy = state.archiveBusy === file;
  const anyBusy = Boolean(state.archiveBusy);
  const active = state.projects.some((project) => project.slug === archive.slug);
  const rowError = state.archiveErrors[file];
  const counts = archive.counts || {};
  const taskCount = Number(counts.tasks) || 0;
  const doneCount = Number(counts.done) || 0;
  const prototypeCount = Number(counts.prototypes) || 0;

  const actions = h(
    'div',
    { class: 'archive-actions' },
    h(
      'a',
      {
        class: 'btn',
        href: archiveDownloadUrl(file),
        download: '',
        aria: { label: `Download ${name} archive` },
      },
      'Download'
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'btn',
        dataset: { archiveRestore: file },
        disabled: anyBusy,
        aria: { expanded: confirms ? 'true' : 'false' },
        onClick: () => (confirms ? cancelArchiveRestore(file) : beginArchiveRestore(file)),
      },
      'Restore'
    )
  );

  return h(
    'article',
    {
      class: `archive-item${busy ? ' is-busy' : ''}`,
      dataset: { archiveFile: file, slug: archive.slug || '' },
    },
    h(
      'div',
      { class: 'archive-item-main' },
      h(
        'div',
        { class: 'archive-title-row' },
        h('h2', { class: 'archive-name' }, name),
        archive.slug ? h('span', { class: 'slug-pill' }, archive.slug) : null,
        active ? h('span', { class: 'archive-flag' }, 'Active project') : null
      ),
      h(
        'p',
        { class: 'archive-sub' },
        h('time', { datetime: archive.archivedAt || '' }, formatArchiveDate(archive.archivedAt)),
        h('span', { class: 'archive-sep', aria: { hidden: 'true' } }, '/'),
        h('code', { class: 'archive-file' }, file)
      ),
      archive.note ? h('p', { class: 'archive-note' }, archive.note) : null,
      h(
        'dl',
        { class: 'archive-meta' },
        h(
          'div',
          {},
          h('dt', {}, 'Tasks'),
          h(
            'dd',
            {},
            String(taskCount),
            h('span', {}, ` (${doneCount} done)`)
          )
        ),
        h(
          'div',
          {},
          h('dt', {}, 'Prototypes'),
          h('dd', {}, String(prototypeCount))
        ),
        archive.size !== undefined
          ? h(
              'div',
              {},
              h('dt', {}, 'Size'),
              h('dd', {}, formatBytes(archive.size) || '—')
            )
          : null
      )
    ),
    actions,
    confirms
      ? h(
          'div',
          { class: 'archive-confirm' },
          h(
            'p',
            {},
            `Restore "${name}" (${archive.slug}) as an active project? Its ` +
              `${pluralize(taskCount, 'task')} and ${pluralize(prototypeCount, 'prototype')} ` +
              'will be extracted into the hub.'
          ),
          h(
            'div',
            { class: 'archive-confirm-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn',
                disabled: anyBusy,
                onClick: () => cancelArchiveRestore(file),
              },
              'Cancel'
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-primary',
                dataset: { archiveConfirm: file },
                disabled: anyBusy,
                onClick: () => confirmArchiveRestore(file),
              },
              busy ? 'Restoring…' : 'Restore project'
            )
          )
        )
      : null,
    rowError ? h('p', { class: 'archive-row-error', role: 'alert' }, rowError) : null
  );
}

function renderArchiveView() {
  if (!els.archiveList) return;
  els.archiveSummary.replaceChildren();
  renderWarningsInto(els.archiveWarnings, state.archiveWarnings);
  els.archiveNotice.replaceChildren();
  els.archiveNotice.hidden = true;
  els.archiveError.replaceChildren();
  els.archiveError.hidden = true;
  els.archiveEmpty.replaceChildren();
  els.archiveEmpty.hidden = true;
  els.archiveList.replaceChildren();
  if (els.archiveRefresh) {
    els.archiveRefresh.disabled = state.archivesLoading || Boolean(state.archiveBusy);
  }

  const totalSize = state.archives.reduce((sum, archive) => sum + (Number(archive.size) || 0), 0);
  if (state.archivesLoaded) {
    els.archiveSummary.textContent =
      `${pluralize(state.archives.length, 'archive')}` +
      (totalSize > 0 ? ` · ${formatBytes(totalSize)}` : '');
  } else if (state.archivesLoading) {
    els.archiveSummary.textContent = 'Loading archives…';
  }

  if (state.archiveNotice) {
    els.archiveNotice.hidden = false;
    const { name, slug, warning } = state.archiveNotice;
    els.archiveNotice.append(
      h(
        'span',
        { class: 'archive-notice-text' },
        `Restored "${name}" as an active project.`,
        warning ? h('span', { class: 'archive-notice-warning' }, ` ${warning}`) : null
      ),
      h(
        'div',
        { class: 'archive-notice-actions' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onClick: () => {
              setTab('board', { updateHash: true });
            },
          },
          'Open board'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn',
            onClick: () => {
              state.archiveNotice = null;
              renderArchiveView();
            },
          },
          'Dismiss'
        )
      )
    );
    if (slug) els.archiveNotice.dataset.slug = slug;
  }

  if (state.archivesError) {
    els.archiveError.hidden = false;
    els.archiveError.append(
      h('span', { class: 'error-text' }, state.archivesError),
      h('button', { type: 'button', class: 'btn btn-ghost', onClick: loadArchives }, 'Retry')
    );
  }

  if (state.archivesLoading && !state.archivesLoaded) {
    els.archiveList.append(
      h('div', { class: 'loading-panel', role: 'status' }, 'Loading archives…')
    );
    return;
  }

  if (state.archivesLoaded && state.archives.length === 0) {
    els.archiveEmpty.hidden = false;
    els.archiveEmpty.append(
      h('h2', {}, 'No archives yet'),
      h(
        'p',
        {},
        'Archive a finished project from the CLI: ',
        h('code', {}, 'taskvas archive <slug> --note "…"')
      )
    );
    return;
  }

  if (!state.archivesLoaded) return;
  els.archiveList.append(...state.archives.map(renderArchiveItem));
}

function wireArchive() {
  if (els.archiveRefresh) {
    els.archiveRefresh.addEventListener('click', () => loadArchives());
  }
}

function render() {
  renderBoardView();
  renderSheetStrip();
  renderCanvasView();
  renderArchiveView();
}

function init() {
  wireTheme();
  wireTabs();
  wireProjectSelect();
  wireTaskDialog();
  wireArchive();
  setTab(tabFromHash(), { updateHash: false });
  loadProjects();
}

init();
