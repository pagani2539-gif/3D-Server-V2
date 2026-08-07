import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateCanary } from '../dist/migration/canary-gate.js';
import { ShadowComparator } from '../dist/migration/shadow-comparator.js';

const snapshot = (source, state = 'COMPLETED') => ({ source, sensorId: '1', transitId: '200', state, lane: '1', pcdTransitId: '200' });

test('compares shadow records by sensorId and transitId', () => {
  const comparator = new ShadowComparator();
  assert.equal(comparator.compare(snapshot('legacy'), snapshot('candidate')).outcome, 'match');
  assert.equal(comparator.compare(snapshot('legacy'), snapshot('candidate', 'PCD_FAILED')).outcome, 'field-mismatch');
  assert.equal(comparator.compare(snapshot('legacy'), undefined).outcome, 'legacy-only');
  assert.equal(comparator.compare(undefined, snapshot('candidate')).outcome, 'candidate-only');
});

test('canary gate blocks insufficient samples and unsafe rates', () => {
  const criteria = { minSamples: 10, maxPcdFailureRate: 0.1, maxProcessingFailureRate: 0.05, maxShadowMismatchRate: 0.05, maxDuplicateCompleted: 0 };
  const blocked = evaluateCanary({ samples: 5, exactPcd: 4, pcdFailed: 1, processingFailed: 0, duplicateCompleted: 0, shadowMismatches: 0 }, criteria);
  assert.equal(blocked.pass, false);
  assert.ok(blocked.reasons.includes('insufficient-samples'));
  const passed = evaluateCanary({ samples: 20, exactPcd: 20, pcdFailed: 0, processingFailed: 0, duplicateCompleted: 0, shadowMismatches: 0 }, criteria);
  assert.equal(passed.pass, true);
});
