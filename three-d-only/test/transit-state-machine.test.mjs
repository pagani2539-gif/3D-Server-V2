import assert from 'node:assert/strict';
import test from 'node:test';
import { TransitStateMachine } from '../dist/domain/transit-state-machine.js';

const event = (type, id) => ({
  sensorId: '1',
  type,
  attributes: { id, lane: '1' },
  receivedAt: new Date().toISOString(),
  rawXml: `<${type} id="${id}"/>`,
});

test('requires exact PCD before processing and completion', () => {
  const machine = new TransitStateMachine();
  machine.apply(event('transit_begin', '10'));
  const end = machine.apply(event('transit_end', '10'));
  assert.equal(end.record.state, 'END_RECEIVED');
  const mismatch = machine.markPcd(end.record, false, {
    requestedTransitId: '10', contentLength: 4, header: { trsId: '9' }, state: 'mismatch', receivedAt: '', durationMs: 1,
  });
  assert.equal(mismatch.record.state, 'WAITING_PCD');
  assert.equal(machine.markProcessing(mismatch.record).changed, false);
  const exact = machine.markPcd(mismatch.record, true, {
    requestedTransitId: '10', contentLength: 4, header: { trsId: '10' }, state: 'exact-match', receivedAt: '', durationMs: 1,
  });
  assert.equal(exact.record.state, 'PCD_VERIFIED');
  assert.equal(machine.markProcessing(exact.record).record.state, 'PROCESSING');
  assert.equal(machine.markCompleted(exact.record).record.state, 'COMPLETED');
});

test('discard is terminal and never becomes completed', () => {
  const machine = new TransitStateMachine();
  machine.apply(event('transit_begin', '11'));
  const discarded = machine.apply(event('transit_discard', '11'));
  assert.equal(discarded.record.state, 'DISCARDED');
  const end = machine.apply(event('transit_end', '11'));
  assert.equal(end.changed, false);
  assert.equal(end.record.state, 'DISCARDED');
});
