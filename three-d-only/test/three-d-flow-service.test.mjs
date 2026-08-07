import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryTransitRepository } from '../dist/persistence/transit-repository.js';
import { ThreeDFlowService } from '../dist/service/three-d-flow-service.js';

const event = (type, id) => ({
  sensorId: '1', type, attributes: { id, lane: '1' }, receivedAt: new Date().toISOString(), rawXml: `<${type} id="${id}"/>`,
});

const artifact = (id, returnedId, state) => ({
  requestedTransitId: id,
  contentLength: 10,
  header: { trsId: returnedId },
  state,
  receivedAt: new Date().toISOString(),
  durationMs: 1,
  body: Buffer.from(`# Lane2 trs_id:${returnedId}\nFIELDS x y z rgb\nPOINTS 2\nDATA ascii\n1 2 3 10\n4 5 6 20\n`),
});

test('runs begin/end through persisted PCD readiness and stops at verified state', async () => {
  const repository = new InMemoryTransitRepository();
  let calls = 0;
  const published = [];
  const flow = new ThreeDFlowService(repository, {
    fetchByTransitId: async (id) => {
      calls += 1;
      return calls === 1 ? artifact(id, '49', 'mismatch') : artifact(id, id, 'exact-match');
    },
  }, undefined, { maxAttempts: 3, maxWaitMs: 100, initialDelayMs: 0, maxDelayMs: 0 }, undefined, undefined, {
    publish: async (name, payload) => published.push({ name, payload }),
  });
  await flow.handleEvent(event('transit_begin', '50'));
  const result = await flow.handleEvent(event('transit_end', '50'));
  const saved = await repository.get('1:50');
  assert.equal(result.pcd.exact, true);
  assert.equal(result.pcd.attempts, 2);
  assert.equal(saved.state, 'COMPLETED');
  assert.equal(saved.version, 7);
  assert.equal(result.pcd.processing.valid, true);
  assert.equal(result.pcd.processing.pointCount, 2);
  assert.equal(published.length, 1);
  assert.equal(published[0].name, '3d.completed');
});

test('does not fetch PCD for discarded transit', async () => {
  const repository = new InMemoryTransitRepository();
  let calls = 0;
  const flow = new ThreeDFlowService(repository, { fetchByTransitId: async () => { calls += 1; return artifact('51', '51', 'exact-match'); } });
  await flow.handleEvent(event('transit_begin', '51'));
  const result = await flow.handleEvent(event('transit_discard', '51'));
  assert.equal(result.change.record.state, 'DISCARDED');
  assert.equal(calls, 0);
});
