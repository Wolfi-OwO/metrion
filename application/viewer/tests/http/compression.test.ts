import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import express from 'express';

const { mountFrontend } = await import('../../dist/static-frontend.js');

// The client is only there after a client build and the `public` link the image has.
const built = existsSync(new URL('../../public/index.html', import.meta.url));

test('the client is served compressed', { skip: !built && 'no built client' }, async () => {
  const app = express();
  mountFrontend(app);
  const server = app.listen(0);
  try {
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/`, {
      headers: { 'accept-encoding': 'gzip' },
    });
    assert.equal(res.headers.get('content-encoding'), 'gzip');
  } finally {
    server.close();
  }
});
