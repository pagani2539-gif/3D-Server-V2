import { buildDashboardStats } from '../lib/dashboardStats';

describe('buildDashboardStats', () => {
  test('aggregates dynamic lanes, quality and speeds', () => {
    const rows = [
      { lane: 1, speed: 60, timestamp: '2026-07-17T08:00:00', pathPCD: 'a', pathImage: 'b', pathOverviewImage: 'c', license_plate: 'กก1', province: 'กรุงเทพฯ', typeCar: 2 },
      { lane: 3, speed: 40, timestamp: '2026-07-17T08:30:00', pathPCD: 'a', pathImage: '', pathOverviewImage: '', license_plate: '', typeCar: 4 },
      { lane: 1, speed: 50, timestamp: '2026-07-17T09:00:00', pathPCD: 'a', pathImage: 'b', pathOverviewImage: '', license_plate: 'ขข2', typeCar: 2 },
    ];
    const result = buildDashboardStats(rows, new Date('2026-07-17T10:00:00'));
    expect(result.total).toBe(3);
    expect(result.lanes.map((item) => item.lane)).toEqual(['1', '3']);
    expect(result.lanes[0].averageSpeed).toBe(55);
    expect(result.complete).toBe(2);
    expect(result.quality).toMatchObject({ missingLpr: 1, missingOverview: 2, missingPcd: 0, missingOcr: 1, missingProvince: 2, lprRead: 1, lprReadRate: 33, needsReview: 2 });
    expect(result.hourly[8].count).toBe(2);
    expect(result.traffic).toMatchObject({ recentCount: 1, previousHourCount: 2, trendPercent: -50 });
    expect(result.lanes[0]).toMatchObject({ recentCount: 1, lprReadRate: 50 });
  });

  test('treats a rendered PCD image as available and avoids a fake traffic trend', () => {
    const result = buildDashboardStats([
      { lane: 1, speed: 20, timestamp: '2026-07-17T10:00:00', pathPCD: '', pathPCDImage: 'rendered.jpg', pathImage: 'lpr.jpg', license_plate: 'กข-1', province: 'กรุงเทพฯ' },
    ], new Date('2026-07-17T10:30:00'));

    expect(result.complete).toBe(1);
    expect(result.completeness).toBe(100);
    expect(result.traffic).toMatchObject({ recentCount: 1, previousHourCount: 0, trendPercent: null });
  });

  test('does not flag a missing Overview image when the lane capability is disabled', () => {
    const result = buildDashboardStats([
      { lane: 2, timestamp: '2026-07-17T10:00:00', pathPCD: 'pcd', pathImage: 'lpr.jpg', pathOverviewImage: '', license_plate: 'กข-1', province: 'กรุงเทพฯ', overviewExpected: false },
    ], new Date('2026-07-17T10:30:00'));

    expect(result.quality).toMatchObject({ missingOverview: 0, needsReview: 0 });
  });
});
