import assert from 'node:assert/strict';
import test from 'node:test';
import { MongoRuntime } from '../dist/runtime/mongo-runtime.js';

class FakeCollection {
  constructor() { this.indexes = []; }
  async findOne() { return null; }
  async insertOne() {}
  async replaceOne() { return { matchedCount: 1 }; }
  async createIndex(keys, options) { this.indexes.push({ keys, options }); }
}

class FakeDatabase {
  constructor() { this.collectionValue = new FakeCollection(); this.pings = 0; }
  collection() { return this.collectionValue; }
  async command() { this.pings += 1; }
}

class FakeClient {
  constructor() { this.database = new FakeDatabase(); this.connected = false; this.closed = false; }
  async connect() { this.connected = true; }
  db() { return this.database; }
  async close() { this.closed = true; }
}

test('starts Mongo runtime, pings, creates indexes, and shuts down cleanly', async () => {
  const client = new FakeClient();
  const runtime = new MongoRuntime({ create: () => client }, 'mongodb://example', 'three_d', 'transits');
  await runtime.start();
  assert.equal(runtime.health().state, 'ready');
  assert.equal(client.database.pings, 1);
  assert.equal(client.database.collectionValue.indexes.length, 2);
  await runtime.stop();
  assert.equal(runtime.health().state, 'stopped');
  assert.equal(client.closed, true);
});
