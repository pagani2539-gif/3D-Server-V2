import { bangkokStartOfDay, dateInputWindow, exportReportTransactions, fetchDashboardData, fetchMeasurementStatistics, fetchOperationsOverview, fetchReportSummary, fetchSensorAnalytics, fetchStatisticsOverview, fetchVehicleClassSummary, normalizeTransaction, classifyLprTransaction, readStatisticsFilters, resolveStatisticsGranularity, searchMeasurementTransactions, searchReportTransactions, todayInputWindow, writeStatisticsFilters } from '../lib/dashboardApi';

describe('dashboard and transaction data mapping', () => {
  it('rolls the current date at Bangkok midnight regardless of browser timezone', () => {
    expect(todayInputWindow(new Date('2026-08-08T16:59:59.000Z'))).toMatchObject({ startDate: '2026-08-08', stopDate: '2026-08-08' });
    expect(todayInputWindow(new Date('2026-08-08T17:00:00.000Z'))).toMatchObject({ startDate: '2026-08-09', stopDate: '2026-08-09' });
  });

  it('builds a Bangkok midnight boundary independently of browser timezone', () => {
    expect(bangkokStartOfDay('2026-08-09').toISOString()).toBe('2026-08-08T17:00:00.000Z');
  });

  it('uses the Thai vehicle class name for Thai UI copy', () => {
    expect(normalizeTransaction({ detailedClassName: 'Coach', detailedClassNameTh: 'รถโค้ช' }, 'th').type).toBe('รถโค้ช');
    expect(normalizeTransaction({ detailedClassName: 'Coach', detailedClassNameTh: 'รถโค้ช' }, 'en').type).toBe('Coach');
  });

  it('labels legacy-only vehicle classes without changing the raw legacy value', () => {
    expect(normalizeTransaction({ typeCar: '6' }, 'en')).toMatchObject({ type: 'Legacy class 6', typeTh: 'ข้อมูลประเภทรถเดิม 6', legacyType: '6' });
  });

  it('builds the backend date format and normalizes transaction dimensions', () => {
    expect(dateInputWindow('2026-07-16', '2026-07-16')).toEqual({ startDate: '16-07-2026 00:00', stopDate: '16-07-2026 23:59' });
    expect(dateInputWindow('2026-07-16', '2026-07-16', '08:15', '12:45')).toEqual({ startDate: '16-07-2026 08:15', stopDate: '16-07-2026 12:45' });
    expect(normalizeTransaction({ _id: '1', license_plate: 'กข-1234', station: 'Station 01', lane: 3, long: 12400, width: 2500, hight: 4100, pathImage: '/public/lpr.jpg', pathOverviewImage: '/public/overview.jpg', pathPCD: '/public/pcd.pcd' })).toMatchObject({ plate: 'กข-1234', lane: 3, dimensions: '12.40 × 2.50 × 4.10', overviewImage: '/backend/public/overview.jpg', hasLpr: true, hasPcd: true });
  });

  it('classifies LPR quality into mutually exclusive statuses', () => {
    expect(classifyLprTransaction({ pathImage: '/lpr.jpg', license_plate: 'กข 1234', province: 'กรุงเทพฯ' })).toBe('complete');
    expect(classifyLprTransaction({ pathImage: '/lpr.jpg', license_plate: 'กข 12', province: '' })).toBe('incomplete');
    expect(classifyLprTransaction({ pathImage: '/lpr.jpg', license_plate: '', province: '' })).toBe('notRead');
    expect(classifyLprTransaction({ pathImage: '', license_plate: '', province: '' })).toBe('notRead');
  });

  it('sends the selected Overview date range and lane to both data endpoints', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [{ _id: 'lane-2', lane: 2 }], page: 1, pageSize: 200, total: 1, totalPages: 1 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: {
        asOf: '2026-07-17T12:00:00.000Z',
        source: { mode: 'raw' },
        overview: { contractVersion: 'overview.v1', kpis: { totalRecords: 1 }, traffic: { hourly: [], daily: [] }, lanes: [], quality: {} },
        vehicleClasses: { total: 1, groups: [], details: [] },
        measurements: { total: 1 },
      } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [{ lane: 2, overviewEnabled: false }] }) });

    const result = await fetchDashboardData('', undefined, { startDate: '2026-07-16', stopDate: '2026-07-17', lane: '2' });

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ startDate: '16-07-2026 00:00', stopDate: '17-07-2026 23:59', lane: 2, page: 1, pageSize: 200 });
    expect(global.fetch.mock.calls[2][0]).toContain('/report-3d/statistics-overview');
    expect(JSON.parse(global.fetch.mock.calls[2][1].body)).toMatchObject({ startDate: '16-07-2026 00:00', stopDate: '17-07-2026 23:59', lane: 2 });
    expect(global.fetch.mock.calls[3][0]).toContain('/overview-snapshot/capabilities');
    expect(result.transactions[0]).toMatchObject({ lane: 2, overviewExpected: false });
    expect(result.statisticsSource).toEqual({ mode: 'raw' });
  });

  it('requests the report summary without changing the legacy transaction endpoint', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { total: 10, lpr: { complete: 8 } } }) });

    await fetchReportSummary({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-16', lane: '2' });

    expect(global.fetch.mock.calls[0][0]).toContain('/report-3d/summary');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ startDate: '16-07-2026 00:00', stopDate: '16-07-2026 23:59', lane: 2 });
  });

  it('requests authenticated Operations telemetry and Sensor analytics', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { lanes: [{ lane: 1 }] } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { lanes: [{ lane: 1, averageGap: 10 }] } }) });

    await expect(fetchOperationsOverview({ token: 'token', limit: 25 })).resolves.toMatchObject({ lanes: [{ lane: 1 }] });
    await expect(fetchSensorAnalytics({ token: 'token', hours: 12 })).resolves.toMatchObject({ lanes: [{ lane: 1, averageGap: 10 }] });
    expect(global.fetch.mock.calls[0][0]).toContain('/operations/overview?limit=25');
    expect(global.fetch.mock.calls[1][0]).toContain('/operations/sensor-analytics?hours=12');
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer token');
  });

  it('selects hourly, daily and monthly buckets from the requested date range', () => {
    expect(resolveStatisticsGranularity('2026-08-04', '2026-08-04')).toBe('hour');
    expect(resolveStatisticsGranularity('2026-08-01', '2026-08-31')).toBe('day');
    expect(resolveStatisticsGranularity('2026-01-01', '2026-08-04')).toBe('month');
    expect(resolveStatisticsGranularity('2026-08-04', '2026-08-04', 'day')).toBe('day');
  });

  it('sends one snapshot time and station filter to report statistics requests', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { total: 0 } }) });
    const asOf = '2026-08-04T08:30:00.000Z';

    await fetchReportSummary({ token: 'token', startDate: '2026-08-04', stopDate: '2026-08-04', stationId: '28', asOf });

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ stationId: '28', asOf });
  });

  it('requests the additive vehicle class summary endpoint', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { total: 2, groups: [], details: [] } }) });

    await fetchVehicleClassSummary({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-16', lane: '2' });

    expect(global.fetch.mock.calls[0][0]).toContain('/report-3d/vehicle-class-summary');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ startDate: '16-07-2026 00:00', stopDate: '16-07-2026 23:59', lane: 2 });
  });

  it('requests the composite statistics endpoint with one snapshot', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { contractVersion: 'statistics-overview.v1', report: { total: 2 } } }) });
    const asOf = '2026-08-04T08:30:00.000Z';

    await fetchStatisticsOverview({ token: 'token', startDate: '2026-08-04', stopDate: '2026-08-04', stationId: '28', lane: '2', asOf });

    expect(global.fetch.mock.calls[0][0]).toContain('/report-3d/statistics-overview');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ stationId: '28', lane: 2, groupBy: 'hour', asOf });
  });

  it('does not persist a report date range across a browser refresh', () => {
    window.history.replaceState({}, '', '/?report=traffic');
    writeStatisticsFilters({ startDate: '2026-08-01', stopDate: '2026-08-04', stationId: '28', lane: '2', groupBy: 'auto' }, { report: 'traffic' });

    expect(window.location.search).not.toContain('startDate=2026-08-01');
    expect(window.location.search).not.toContain('stopDate=2026-08-04');
    expect(window.location.search).toContain('lane=2');
    expect(window.location.search).not.toContain('groupBy');
    expect(readStatisticsFilters({ startDate: '', stopDate: '', stationId: '', lane: '' })).toMatchObject({
      startDate: '', stopDate: '', stationId: '28', lane: '2',
    });
  });

  it('ignores legacy date parameters already present in the URL', () => {
    window.history.replaceState({}, '', '/?view=overview&startDate=2026-07-04&stopDate=2026-08-04');

    expect(readStatisticsFilters({ startDate: '2026-08-04', stopDate: '2026-08-04' })).toMatchObject({
      startDate: '2026-08-04', stopDate: '2026-08-04',
    });
  });

  it('persists Overview filters without retaining a report tab route', () => {
    window.history.replaceState({}, '', '/?report=classes');
    writeStatisticsFilters({ startDate: '2026-08-04', stopDate: '2026-08-04', lane: '1' }, { view: 'overview' });

    expect(window.location.search).toContain('view=overview');
    expect(window.location.search).not.toContain('report=');
    expect(readStatisticsFilters({ lane: '' }).lane).toBe('1');
  });

  it('sends advanced report filters and independent quality statuses', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [], total: 0 } }) });

    await searchReportTransactions({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-16', plate: 'กข', province: 'กรุงเทพ', typeCar: '4', lprStatus: 'lpr_complete', transactionStatus: 'needs_review', page: 2, pageSize: 50 });

    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({
      plate: 'กข', province: 'กรุงเทพ', typeCar: '4', lprStatus: 'lpr_complete', transactionStatus: 'needs_review', page: 2, pageSize: 50,
    });
  });

  it('uses the additive measurement endpoints with explicit units and comparison option', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { units: { length: 'm', speed: 'km/h' } } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [], total: 0 } }) });

    await fetchMeasurementStatistics({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-17', lane: '2', groupBy: 'day', comparePrevious: true });
    await searchMeasurementTransactions({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-17', measurementStatus: 'incomplete', page: 2, pageSize: 25 });

    expect(global.fetch.mock.calls[0][0]).toContain('/report-3d/measurement-statistics');
    expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toMatchObject({ lane: 2, groupBy: 'day', comparePrevious: true });
    expect(global.fetch.mock.calls[1][0]).toContain('/report-3d/measurement-transactions/search');
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toMatchObject({ measurementStatus: 'incomplete', page: 2, pageSize: 25 });
  });

  it('exports every server-search page without requesting removed manual summary history', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [{ _id: '1' }], total: 2, totalPages: 2 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { items: [{ _id: '2' }], total: 2, totalPages: 2 } }) });

    await expect(exportReportTransactions({ token: 'token', startDate: '2026-07-16', stopDate: '2026-07-16' })).resolves.toMatchObject({ total: 2, items: [{ _id: '1' }, { _id: '2' }] });
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(global.fetch.mock.calls.some(([url]) => url.includes('/report-3d/lpr-summary'))).toBe(false);
  });
});
