export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiFetch(path, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const init = {
    ...rest,
    headers: { Accept: 'application/json', ...headers },
  };
  if (body !== undefined) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
    if (!init.headers['Content-Type'] && !init.headers['content-type']) {
      init.headers['Content-Type'] = 'application/json';
    }
  }

  let response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiError('Cannot reach the Taskvas server. Is "taskvas start" still running?');
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      data && typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }
  return data;
}

export function getProjects() {
  return apiFetch('/api/projects');
}

export function getProject(slug) {
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}`);
}

export function getArchives() {
  return apiFetch('/api/archives');
}

export function restoreArchive(file) {
  return apiFetch('/api/archives/restore', {
    method: 'POST',
    body: { file },
  });
}

export function createTask(slug, input) {
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}/tasks`, {
    method: 'POST',
    body: input,
  });
}

export function updateTask(slug, id, patch) {
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
  });
}

export function deleteTask(slug, id) {
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getComments(slug, { status, prototypeId } = {}) {
  const params = new URLSearchParams();
  if (status !== undefined) params.set('status', status);
  if (prototypeId !== undefined) params.set('prototypeId', prototypeId);
  const query = params.toString();
  return apiFetch(
    `/api/projects/${encodeURIComponent(slug)}/comments${query ? `?${query}` : ''}`
  );
}

export function createComment(slug, input) {
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}/comments`, {
    method: 'POST',
    body: input,
  });
}

export function updateComment(slug, id, patch) {
  return apiFetch(
    `/api/projects/${encodeURIComponent(slug)}/comments/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: patch,
    }
  );
}

export function deleteComment(slug, id) {
  return apiFetch(
    `/api/projects/${encodeURIComponent(slug)}/comments/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    }
  );
}

export function saveCanvas(slug, canvas, { keepalive = false } = {}) {
  const options = {
    method: 'PUT',
    body: canvas,
  };
  if (keepalive) options.keepalive = true;
  return apiFetch(`/api/projects/${encodeURIComponent(slug)}/canvas`, options);
}
