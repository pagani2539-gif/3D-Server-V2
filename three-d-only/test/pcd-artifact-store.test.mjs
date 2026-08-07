import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { FilePcdArtifactStore, MemoryPcdArtifactStore } from '../dist/storage/pcd-artifact-store.js';

test('stores PCD by sensor/transit identity and returns digest', async () => {
  const body = Buffer.from('pcd-body');
  const store = new MemoryPcdArtifactStore();
  const ref = await store.put({ sensorId: '1', transitId: '70', body });
  assert.equal(ref.key, '1/70.pcd');
  assert.deepEqual(Buffer.from(store.get(ref.key)), body);
  assert.equal(ref.bytes, body.length);
});

test('file store writes atomically under the configured root', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'three-d-only-'));
  try {
    const body = Buffer.from('pcd-body');
    const ref = await new FilePcdArtifactStore(root).put({ sensorId: 'sensor/1', transitId: '71', body });
    assert.equal(ref.key, 'sensor_1/71.pcd');
    assert.deepEqual(await readFile(path.join(root, ref.key)), body);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
