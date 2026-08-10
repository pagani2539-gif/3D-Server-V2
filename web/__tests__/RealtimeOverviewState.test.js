import { buildTransactionStages, formatMillisecondsAsSeconds, pipelineSummary, pipelineSummaryState } from '../components/TransactionDetailDialog';

const t = (key) => key;

describe('Realtime Overview capability state', () => {
  test('marks Overview as disabled instead of waiting and excludes it from the completion denominator', () => {
    const vehicle = {
      id: 'transaction-1',
      type: 'Truck',
      hasPcd: true,
      hasLpr: true,
      hasOverview: false,
      overviewExpected: false,
      hasOcr: true,
    };
    const stages = buildTransactionStages(vehicle, t);
    const overview = stages.find(([label]) => label === 'live.stageOverview');

    expect(overview).toEqual(['live.stageOverview', 'cameraOff', 'disabled']);
    expect(pipelineSummaryState(stages)).toBe('success');
    expect(pipelineSummary(stages, t)).toBe('7/7 live.pipelineSuccess');
  });

  test('keeps a missing enabled Overview image in processing state', () => {
    const stages = buildTransactionStages({
      id: 'transaction-2',
      type: 'Truck',
      hasPcd: true,
      hasLpr: true,
      hasOverview: false,
      overviewExpected: true,
      hasOcr: true,
    }, t);

    expect(stages.find(([label]) => label === 'live.stageOverview')[2]).toBe('processing');
    expect(pipelineSummaryState(stages)).toBe('processing');
  });

  test('converts raw Sensor milliseconds to readable seconds without changing the value', () => {
    expect(formatMillisecondsAsSeconds(12352, 'en')).toBe('12.352');
    expect(formatMillisecondsAsSeconds(13298, 'th')).toBe('13.298');
    expect(formatMillisecondsAsSeconds(1115, 'en')).toBe('1.115');
    expect(formatMillisecondsAsSeconds(null, 'th')).toBeNull();
  });
});
