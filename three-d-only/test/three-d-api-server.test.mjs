import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryTransitRepository } from '../dist/persistence/transit-repository.js';
import { ThreeDApiServer } from '../dist/runtime/three-d-api-server.js';

test('reads a transit by sensorId and transitId without timestamp lookup', async () => {
  const repository = new InMemoryTransitRepository();
  await repository.save({ key: '1:100', sensorId: '1', transitId: '100', state: 'COMPLETED', createdAt: '', updatedAt: '' });
  const server = new ThreeDApiServer(repository);
  await server.start(0);
  const response = await fetch(`http://127.0.0.1:${server.port()}/3d/transits/1/100`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.transitId, '100');
  const missing = await fetch(`http://127.0.0.1:${server.port()}/3d/transits/1/999`);
  assert.equal(missing.status, 404);
  await server.stop();
});
