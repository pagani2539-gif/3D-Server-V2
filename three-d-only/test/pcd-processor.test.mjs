import assert from 'node:assert/strict';
import test from 'node:test';
import { PcdProcessor } from '../dist/processing/pcd-processor.js';

const pcd = (trsId, points = '1 2 3 10\n4 5 6 20\n') => Buffer.from([
  `# Lane2 trs_id:${trsId} lane_min_x:1 lane_max_x:6`,
  'FIELDS x y z rgb',
  'SIZE 4 4 4 4',
  'TYPE F F F F',
  'COUNT 1 1 1 1',
  'POINTS 2',
  'DATA ascii',
  points,
].join('\n'));

test('parses exact PCD identity and points', () => {
  const result = new PcdProcessor().process(pcd('60'), '60');
  assert.equal(result.valid, true);
  assert.equal(result.header.trsId, '60');
  assert.equal(result.pointCount, 2);
  assert.equal(result.points[1].z, 6);
});

test('rejects wrong identity, binary data, and empty points', () => {
  const processor = new PcdProcessor();
  assert.equal(processor.process(pcd('61'), '60').valid, false);
  assert.equal(processor.process(Buffer.from('# Lane trs_id:60\nPOINTS 1\nDATA binary\n'), '60').valid, false);
  assert.equal(processor.process(Buffer.from('# Lane trs_id:60\nFIELDS x y z\nPOINTS 0\nDATA ascii\n'), '60').valid, false);
});
