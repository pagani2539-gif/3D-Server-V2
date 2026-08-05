const assert = require('assert');
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const { Report3DQueryService } = require('../dist/service/report3d-query.service');
const { StatisticsOverviewService } = require('../dist/service/statistics-overview.service');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';
const timezone = 'Asia/Bangkok';

const sortBy = (items, key) => [...(items || [])].sort((a, b) => String(a[key]).localeCompare(String(b[key]), 'en', { numeric: true }));
const metricSnapshot = (payload) => Object.fromEntries(['length', 'width', 'height', 'speed'].map((key) => [key, payload.metrics?.[key] || {}]));
const laneSnapshot = (items, measurement = false) => sortBy(items, 'lane').map((item) => measurement ? ({
  lane: item.lane, total: item.total, complete: item.complete, coverage: item.coverage, issues: item.issues, metrics: metricSnapshot(item),
}) : ({
  lane: item.lane, count: item.count, lprComplete: item.lprComplete, lprIncomplete: item.lprIncomplete,
  lprNotRead: item.lprNotRead, transactionComplete: item.transactionComplete, needsReview: item.needsReview,
  averageSpeed: item.averageSpeed,
}));

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const date = process.env.PARITY_DATE || moment.tz(timezone).subtract(1, 'day').format('YYYY-MM-DD');
    const local = moment.tz(date, timezone).format('DD-MM-YYYY');
    const query = { startDate: `${local} 00:00`, stopDate: `${local} 23:59`, groupBy: 'hour', asOf: new Date().toISOString() };
    const [rawReport, rawClasses, rawMeasurements, composite] = await Promise.all([
      Report3DQueryService.getSummary(query),
      Report3DQueryService.getVehicleClassSummary(query),
      Report3DQueryService.getMeasurementStatistics(query),
      StatisticsOverviewService.getStatisticsOverview(query),
    ]);
    assert.strictEqual(composite.source.mode, 'daily-summary', 'closed materialized day must use daily-summary');
    assert.strictEqual(composite.source.sourceTransactionsMutated, false, 'source transactions must remain read-only');
    assert.deepStrictEqual({
      total: composite.report.total,
      lpr: composite.report.lpr,
      transaction: composite.report.transaction,
      averageSpeed: composite.report.averageSpeed,
      hourly: composite.report.hourly,
      daily: composite.report.daily,
      quality: composite.report.quality,
      lanes: laneSnapshot(composite.report.lanes),
      vehicleTypes: sortBy(composite.report.vehicleTypes, 'type'),
    }, {
      total: rawReport.total,
      lpr: rawReport.lpr,
      transaction: rawReport.transaction,
      averageSpeed: rawReport.averageSpeed,
      hourly: rawReport.hourly,
      daily: rawReport.daily,
      quality: rawReport.quality,
      lanes: laneSnapshot(rawReport.lanes),
      vehicleTypes: sortBy(rawReport.vehicleTypes, 'type'),
    }, 'daily report summary must match raw aggregation');
    assert.deepStrictEqual(
      sortBy(composite.vehicleClasses.details, 'key').map(({ key, source, code, legacyCode, group, count }) => ({ key, source, code, legacyCode, group, count })),
      sortBy(rawClasses.details, 'key').map(({ key, source, code, legacyCode, group, count }) => ({ key, source, code, legacyCode, group, count })),
      'daily vehicle classes must match raw aggregation',
    );
    assert.deepStrictEqual({
      total: composite.measurements.total,
      complete: composite.measurements.complete,
      coverage: composite.measurements.coverage,
      issues: composite.measurements.issues,
      metrics: metricSnapshot(composite.measurements),
      trend: composite.measurements.trend,
      lanes: laneSnapshot(composite.measurements.lanes, true),
    }, {
      total: rawMeasurements.total,
      complete: rawMeasurements.complete,
      coverage: rawMeasurements.coverage,
      issues: rawMeasurements.issues,
      metrics: metricSnapshot(rawMeasurements),
      trend: rawMeasurements.trend,
      lanes: laneSnapshot(rawMeasurements.lanes, true),
    }, 'daily measurement summary must match raw aggregation');
    console.log(JSON.stringify({
      mode: 'read-only-parity',
      date,
      sourceMode: composite.source.mode,
      total: composite.report.total,
      reportParity: true,
      vehicleClassParity: true,
      measurementParity: true,
      sourceTransactionsMutated: false,
    }, null, 2));
  } catch (error) {
    console.error(`STATISTICS_SUMMARY_PARITY_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
})();
