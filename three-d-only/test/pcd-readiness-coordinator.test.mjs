import assert from 'node:assert/strict';
import test from 'node:test';
import { PcdReadinessCoordinator } from '../dist/service/pcd-readiness-coordinator.js';
import { TransitStateMachine } from '../dist/domain/transit-state-machine.js';

const event = (type, id) => ({
  sensorId: '1', type, attributes: { id, lane: '1' }, receivedAt: new Date().toISOString(), rawXml: `<${type} id="${id}"/>`,
});

const recordFor = (id) => {
  const machine = new TransitStateMachine();
  machine.apply(event('transit_begin', id));
  return { machine, record: machine.apply(event('transit_end', id)).record };
};

const artifact = (requestedTransitId, trsId, state) => ({
  requestedTransitId, contentLength: 10, header: { trsId }, state, receivedAt: new Date().toISOString(), durationMs: 1,
});

test('retries mismatch and stops only at exact PCD identity', async () => {
  const { machine, record } = recordFor('20');
  let calls = 0;
  const coordinator = new PcdReadinessCoordinator(machine, {
    fetchByTransitId: async () => {
      calls += 1;
      return calls === 1 ? artifact('20', '19', 'mismatch') : artifact('20', '20', 'exact-match');
    },
  }, undefined, { maxAttempts: 3, maxWaitMs: 100, initialDelayMs: 0, maxDelayMs: 0 });
  const result = await coordinator.waitForExactPcd(record);
  assert.equal(result.exact, true);
  assert.equal(result.attempts, 2);
  assert.equal(result.record.state, 'PCD_VERIFIED');
});

test('transitions to PCD_FAILED after bounded attempts', async () => {
  const { machine, record } = recordFor('21');
  const coordinator = new PcdReadinessCoordinator(machine, {
    fetchByTransitId: async () => artifact('21', '20', 'mismatch'),
  }, undefined, { maxAttempts: 2, maxWaitMs: 100, initialDelayMs: 0, maxDelayMs: 0 });
  const result = await coordinator.waitForExactPcd(record);
  assert.equal(result.exact, false);
  assert.equal(result.attempts, 2);
  assert.equal(result.record.state, 'PCD_FAILED');
});
