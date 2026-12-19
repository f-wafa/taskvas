import { FRAME_COUNT } from './frame-presets.js';

export const STATUS_COLUMNS = [
  { id: 'todo', label: 'Todo' },
  { id: 'doing', label: 'Doing' },
  { id: 'done', label: 'Done' },
  { id: 'blocked', label: 'Blocked' },
];

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function buildBoard(tasks = [], prototypes = []) {
  const byTask = new Map();
  for (const prototype of prototypes) {
    if (!prototype || typeof prototype.taskId !== 'string') continue;
    const list = byTask.get(prototype.taskId) || [];
    list.push(prototype);
    byTask.set(prototype.taskId, list);
  }
  return STATUS_COLUMNS.map((column) => ({
    ...column,
    tasks: tasks
      .filter((task) => task.status === column.id)
      .map((task) => {
        const taskPrototypes = byTask.get(task.id) || [];
        return {
          ...task,
          prototypes: taskPrototypes,
          prototypeCount: taskPrototypes.length,
        };
      }),
  }));
}

export function frameVariant(prototype) {
  const key = String((prototype && (prototype.slug || prototype.id)) || '');
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return hash % 4;
}

export function buildFrameSlots(prototypes = [], max = FRAME_COUNT) {
  const list = (Array.isArray(prototypes) ? prototypes : []).filter(Boolean);
  const slots = [];
  for (let index = 0; index < max; index += 1) {
    const prototype = list[index] || null;
    slots.push({
      index: index + 1,
      label: String(index + 1).padStart(2, '0'),
      prototype,
      variant: prototype ? frameVariant(prototype) : 0,
    });
  }
  return { slots, overflow: Math.max(0, list.length - max) };
}
