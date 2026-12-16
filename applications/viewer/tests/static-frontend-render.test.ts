import assert from 'node:assert/strict';
import test from 'node:test';
import { renderIndex } from '../dist/static-frontend.js';

const SHELL = '<html><body><div id="root"></div></body></html>';

test('the landing page gets a heading and text in the first response', () => {
  const html = renderIndex(SHELL, '/');
  assert.match(html, /<h1>One shared time axis for every server you run\.<\/h1>/);
  assert.equal((html.match(/<h1>/g) ?? []).length, 1);
});

test('every other path keeps the built file', () => {
  for (const p of ['/projects', '/auth/google', '/anything'])
    assert.equal(renderIndex(SHELL, p), SHELL);
});
