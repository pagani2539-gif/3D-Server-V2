import {
  classifyLprStatus,
  classifyTransactionStatus,
  LPR_STATUS,
  percentage,
  reportSummaryInvariantIssues,
  bangkokDateParts,
} from '../lib/reportMetrics';

describe('report metric contract', () => {
  test('keeps LPR quality separate from transaction completeness', () => {
    expect(classifyLprStatus({ pathImage: 'lpr.jpg', license_plate: 'กข1234', province: 'กรุงเทพฯ' })).toBe(LPR_STATUS.COMPLETE);
    expect(classifyLprStatus({ pathImage: 'lpr.jpg', license_plate: 'กข1234', province: '' })).toBe(LPR_STATUS.INCOMPLETE);
    expect(classifyLprStatus({ pathImage: '', license_plate: '', province: '' })).toBe(LPR_STATUS.NOT_READ);
    expect(classifyTransactionStatus({ pathPCDImage: 'pcd.png', pathImage: 'lpr.jpg', license_plate: 'กข1234' })).toBe('complete');
    expect(classifyTransactionStatus({ pathPCDImage: 'pcd.png', pathImage: 'lpr.jpg', license_plate: '' })).toBe('needs_review');
  });

  test('returns zero percentage when there is no denominator', () => {
    expect(percentage(0, 0)).toBe(0);
    expect(percentage(25, 100)).toBe(25);
  });

  test('checks that daily, lane and LPR partitions reconcile to the same total', () => {
    expect(reportSummaryInvariantIssues({
      total: 10,
      lpr: { complete: 7, incomplete: 2, notRead: 1 },
      daily: [{ date: '2026-08-03', count: 4 }, { date: '2026-08-04', count: 6 }],
      lanes: [{ lane: '1', count: 5 }, { lane: '2', count: 5 }],
    })).toEqual([]);
    expect(reportSummaryInvariantIssues({
      total: 10,
      lpr: { complete: 7, incomplete: 2, notRead: 0 },
      daily: [{ date: '2026-08-04', count: 9 }],
      lanes: [{ lane: '1', count: 10 }],
    })).toEqual(['lpr_partition', 'daily_total']);
  });

  test('uses the fixed Bangkok day boundary for browser-side fallback grouping', () => {
    expect(bangkokDateParts('2026-08-03T18:30:00.000Z')).toEqual({ date: '2026-08-04', hour: 1 });
  });
});
