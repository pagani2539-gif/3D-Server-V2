import assert from 'node:assert/strict';
import test from 'node:test';
import { RuntimeConfigError, loadRuntimeConfig } from '../dist/runtime/config.js';

test('requires explicit Mongo URI and database without hardcoded credentials', () => {
  assert.throws(() => loadRuntimeConfig({}), RuntimeConfigError);
  const config = loadRuntimeConfig({ THREE_D_MONGO_URI: 'mongodb://example', THREE_D_MONGO_DB: 'three_d' });
  assert.equal(config.mongoUri, 'mongodb://example');
  assert.equal(config.mongoDb, 'three_d');
  assert.equal(config.mongoCollection, 'three_d_transits');
});
