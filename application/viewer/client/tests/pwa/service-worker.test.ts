import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

type Handler = (event: unknown) => void;

/** Runs `sw.js` against a fake worker scope and reports which requests it takes over. */
function takenOver(url: string, mode = 'cors', method = 'GET'): boolean {
  const handlers = new Map<string, Handler>();
  const scope = {
    location: { origin: 'https://viewer.example.test' },
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
  };
  const source = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8').replace(
    '= __SHELL__',
    `= ${JSON.stringify(['/', '/assets/index-abc.js'])}`,
  );
  const never = () => new Promise(() => {});
  new Function('self', 'caches', 'fetch', source)(scope, { match: never }, never);
  let taken = false;
  handlers.get('fetch')!({
    request: { url: new URL(url, scope.location.origin).href, mode, method },
    respondWith: () => (taken = true),
  });
  return taken;
}

test('the service worker leaves API, sign-in and writing requests to the network', () => {
  for (const path of ['/api/v1/session', '/api/v1/projects', '/auth/google', '/openapi.json']) {
    assert.equal(takenOver(path), false, path);
    assert.equal(takenOver(path, 'navigate'), false, path);
  }
  assert.equal(takenOver('/assets/index-abc.js', 'cors', 'POST'), false);
  assert.equal(takenOver('https://elsewhere.example.test/assets/index-abc.js'), false);
});

test('the service worker serves the files of its build and pages', () => {
  assert.equal(takenOver('/assets/index-abc.js'), true);
  assert.equal(takenOver('/projects/x', 'navigate'), true);
  assert.equal(takenOver('/something-else.json'), false);
});
