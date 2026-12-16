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
  const prototypeCounts = new Map();
  for (const prototype of prototypes) {
    if (!prototype || typeof prototype.taskId !== 'string') continue;
    prototypeCounts.set(prototype.taskId, (prototypeCounts.get(prototype.taskId) || 0) + 1);
  }
  return STATUS_COLUMNS.map((column) => ({
    ...column,
    tasks: tasks
      .filter((task) => task.status === column.id)
      .map((task) => ({
        ...task,
        prototypeCount: prototypeCounts.get(task.id) || 0,
      })),
  }));
}
