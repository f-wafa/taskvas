export const STATUSES = ['todo', 'doing', 'done', 'blocked'];
export const PRIORITIES = ['low', 'medium', 'high'];

export const MAX_TITLE = 200;
export const MAX_DESCRIPTION = 20000;
export const MAX_TAG = 32;

export function parseTags(text) {
  const raw = Array.isArray(text) ? text.join(',') : String(text || '');
  const tags = [];
  for (const part of raw.split(',')) {
    const tag = part
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .trim();
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

export function formatTags(tags) {
  return (Array.isArray(tags) ? tags : []).join(', ');
}

export function taskFormValues(task = {}) {
  return {
    title: typeof task.title === 'string' ? task.title : '',
    description: typeof task.description === 'string' ? task.description : '',
    status: STATUSES.includes(task.status) ? task.status : 'todo',
    priority: PRIORITIES.includes(task.priority) ? task.priority : 'medium',
    tags: formatTags(task.tags),
  };
}

export function validateTaskForm(values, { requireStatus = false } = {}) {
  const errors = {};
  const title = String(values?.title ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  if (!title) errors.title = 'Title is required.';
  else if (title.length > MAX_TITLE) errors.title = `Title must be ${MAX_TITLE} characters or fewer.`;

  const description = String(values?.description ?? '').trim();
  if (description.length > MAX_DESCRIPTION) errors.description = 'Description is too long.';

  const priority = values?.priority;
  if (!PRIORITIES.includes(priority)) errors.priority = 'Choose a priority.';

  const status = values?.status;
  if (requireStatus && !STATUSES.includes(status)) errors.status = 'Choose a status.';

  const tags = parseTags(values?.tags);
  if (tags.some((tag) => tag.length > MAX_TAG)) {
    errors.tags = `Tags must be ${MAX_TAG} characters or fewer.`;
  }

  return { valid: Object.keys(errors).length === 0, errors, title, description, tags };
}

export function buildCreatePayload(values) {
  const { title, description, tags } = validateTaskForm(values);
  return { title, description, priority: values.priority, tags };
}

export function buildUpdatePayload(values) {
  const { title, description, tags } = validateTaskForm(values, { requireStatus: true });
  return { title, description, status: values.status, priority: values.priority, tags };
}
