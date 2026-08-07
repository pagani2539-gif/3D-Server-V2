import assert from 'node:assert/strict';
import test from 'node:test';
import { HealthServer } from '../dist/runtime/health-server.js';

const get = (port, path) => fetch(`http://127.0.0.1:${port}${path}`).then(async (response) => ({ status: response.status, body: await response.json() }));

test('serves live and ready health separately', async () => {
  let ready = false;
  const server = new HealthServer({ health: () => ({ mongo: { state: ready ? 'ready' : 'starting' } }) });
  await server.start(0);
  const port = server.port();
  assert.ok(port);
  const live = await get(port, '/health/live');
  const notReady = await get(port, '/health/ready');
  assert.equal(live.status, 200);
  assert.equal(notReady.status, 503);
  ready = true;
  const nowReady = await get(port, '/health/ready');
  assert.equal(nowReady.status, 200);
  await server.stop();
});
