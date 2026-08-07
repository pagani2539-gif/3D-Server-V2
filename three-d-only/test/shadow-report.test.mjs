import assert from 'node:assert/strict';
import test from 'node:test';
import { ShadowReport } from '../dist/migration/shadow-report.js';

const snapshot = (source, transitId, state = 'COMPLETED') => ({ source, sensorId: '1', transitId, state, lane: '1', pcdTransitId: transitId });

test('aggregates shadow outcomes and tracks duplicate completed records', () => {
  const report = new ShadowReport();
  report.add(snapshot('legacy', '301'), snapshot('candidate', '301'));
  report.add(snapshot('legacy', '302'), snapshot('candidate', '302', 'PCD_FAILED'));
  report.add(undefined, snapshot('candidate', '303'));
  report.add(snapshot('legacy', '301'), snapshot('candidate', '301'));
  const summary = report.summary();
  assert.equal(summary.comparisons.length, 4);
  assert.equal(summary.metrics.samples, 3);
  assert.equal(summary.metrics.duplicateCompleted, 1);
  assert.equal(summary.metrics.shadowMismatches, 1);
});
