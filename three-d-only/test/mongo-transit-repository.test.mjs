import assert from 'node:assert/strict';
import test from 'node:test';
import { MongoTransitRepository } from '../dist/persistence/mongo-transit-repository.js';
import { ConcurrencyConflictError } from '../dist/persistence/transit-repository.js';

class FakeCollection {
  constructor() { this.documents = new Map(); this.indexes = []; }
  async findOne(query) {
    const document = this.documents.get(query.key);
    if (!document) return null;
    if (query.version !== undefined && document.version !== query.version) return null;
    return { ...document };
  }
  async insertOne(document) {
    if (this.documents.has(document.key)) {
      const error = new Error('duplicate key');
      error.code = 11000;
      throw error;
    }
    this.documents.set(document.key, { ...document, _id: { generated: true } });
  }
  async replaceOne(query, replacement) {
    assert.equal('_id' in replacement, false);
    const current = await this.findOne(query);
    if (!current) return { matchedCount: 0 };
    this.documents.set(replacement.key, { ...replacement });
    return { matchedCount: 1 };
  }
  async createIndex(keys, options) { this.indexes.push({ keys, options }); }
}

const record = { key: '1:40', sensorId: '1', transitId: '40', state: 'WAITING_END', createdAt: '', updatedAt: '' };

test('creates unique indexes and persists with optimistic version matching', async () => {
  const collection = new FakeCollection();
  const repository = new MongoTransitRepository(collection);
  await repository.ensureIndexes();
  assert.equal(collection.indexes.length, 2);
  const first = await repository.save(record);
  assert.equal(first.version, 1);
  const second = await repository.save({ ...first, state: 'END_RECEIVED' }, first.version);
  assert.equal(second.version, 2);
  assert.equal((await repository.get(record.key)).state, 'END_RECEIVED');
});

test('turns duplicate insert and stale replacement into concurrency conflicts', async () => {
  const collection = new FakeCollection();
  const repository = new MongoTransitRepository(collection);
  await repository.save(record);
  await assert.rejects(() => repository.save(record), ConcurrencyConflictError);
  await assert.rejects(() => repository.save({ ...record, state: 'COMPLETED' }, 0), ConcurrencyConflictError);
});
