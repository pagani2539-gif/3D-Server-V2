import assert from 'node:assert/strict';
import test from 'node:test';
import { InMemoryTransitRepository, ConcurrencyConflictError } from '../dist/persistence/transit-repository.js';
import { TransitLifecycleService } from '../dist/service/transit-lifecycle-service.js';

const event = (type, id) => ({
  sensorId: '1', type, attributes: { id, lane: '1' }, receivedAt: new Date().toISOString(), rawXml: `<${type} id="${id}"/>`,
});

test('persists transit state with increasing versions and ignores duplicate begin', async () => {
  const repository = new InMemoryTransitRepository();
  const lifecycle = new TransitLifecycleService(repository);
  const first = await lifecycle.apply(event('transit_begin', '30'));
  assert.equal(first.record.state, 'WAITING_END');
  assert.equal(first.record.version, 1);
  const duplicate = await lifecycle.apply(event('transit_begin', '30'));
  assert.equal(duplicate.changed, false);
  assert.equal(duplicate.reason, 'duplicate-begin');
  assert.equal(duplicate.record.version, 2);
});

test('rejects stale writes instead of overwriting a newer transit state', async () => {
  const repository = new InMemoryTransitRepository();
  const lifecycle = new TransitLifecycleService(repository);
  const saved = await lifecycle.apply(event('transit_begin', '31'));
  const stale = { ...saved.record, state: 'COMPLETED' };
  await assert.rejects(() => repository.save(stale, 0), ConcurrencyConflictError);
});
