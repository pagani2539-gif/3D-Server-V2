import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryTransitRepository } from '../dist/persistence/transit-repository.js';
import { ThreeDFlowService } from '../dist/service/three-d-flow-service.js';

const event = (type, id) => ({
  sensorId: '1', type, attributes: { id, lane: '1' }, receivedAt: new Date().toISOString(), rawXml: `<${type} id="${id}"/>`,
});

test('marks exact but malformed PCD as PROCESSING_FAILED', async () => {
  const repository = new InMemoryTransitRepository();
  const flow = new ThreeDFlowService(repository, {
    fetchByTransitId: async (id) => ({
      requestedTransitId: id,
      contentLength: 32,
      header: { trsId: id },
      state: 'exact-match',
      receivedAt: new Date().toISOString(),
      durationMs: 1,
      body: Buffer.from(`# Lane trs_id:${id}\nDATA ascii\nnot-a-valid-pcd\n`),
    }),
  }, undefined, { maxAttempts: 1, maxWaitMs: 100, initialDelayMs: 0, maxDelayMs: 0 });
  await flow.handleEvent(event('transit_begin', '90'));
  const result = await flow.handleEvent(event('transit_end', '90'));
  const saved = await repository.get('1:90');
  assert.equal(result.pcd.exact, true);
  assert.equal(result.pcd.state, 'PROCESSING_FAILED');
  assert.equal(saved.state, 'PROCESSING_FAILED');
});
