import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError, apiFetch, getArchives, saveCanvas } from '../web/api.js';

function withMockFetch(t, handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (path, init) => {
    calls.push({ path, init });
    return handler(path, init);
  };
  t.after(() => {
    globalThis.fetch = original;
  });
  return calls;
}

function jsonResponse(value, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    text: async () => JSON.stringify(value),
  };
}

test('apiFetch sends JSON headers and passes keepalive through saveCanvas', async (t) => {
  const calls = withMockFetch(t, () => jsonResponse({ ok: true }));
  const canvas = { version: 1, prototypes: {} };

  const saved = await saveCanvas('demo', canvas, { keepalive: true });
  assert.deepEqual(saved, { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/api/projects/demo/canvas');
  assert.equal(calls[0].init.method, 'PUT');
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.headers.Accept, 'application/json');
  assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].init.body), canvas);

  await saveCanvas('demo', canvas);
  assert.equal(Object.hasOwn(calls[1].init, 'keepalive'), false);

  const archives = await getArchives();
  assert.deepEqual(archives, { ok: true });
  assert.equal(calls[2].path, '/api/archives');
});

test('apiFetch surfaces structured API errors and network failures', async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });

  globalThis.fetch = async () => jsonResponse({ error: 'Content-Type must be application/json.' }, { ok: false, status: 415 });
  await assert.rejects(
    () => apiFetch('/api/projects/demo/tasks', { method: 'POST', body: { title: 'x' } }),
    (error) =>
      error instanceof ApiError &&
      error.status === 415 &&
      error.message === 'Content-Type must be application/json.'
  );

  globalThis.fetch = async () => {
    throw new Error('offline');
  };
  await assert.rejects(
    () => apiFetch('/api/projects'),
    (error) => error instanceof ApiError && error.status === 0 && /Cannot reach/.test(error.message)
  );
});
