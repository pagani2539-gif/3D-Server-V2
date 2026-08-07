import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePcdHeader } from '../dist/adapters/pcd-http-adapter.js';

test('extracts identity from PCD header, not filename', () => {
  const body = Buffer.from('# Main [trs_id:42] [pcd_name:transit_4.pcd]\n# Class: Car Class_id:200\nDATA ascii\n');
  const header = parsePcdHeader(body);
  assert.equal(header.trsId, '42');
  assert.equal(header.pcdName, 'transit_4.pcd');
});
