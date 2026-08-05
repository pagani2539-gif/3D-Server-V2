const assert = require('assert');
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const { Report3DQueryService } = require('../dist/service/report3d-query.service');
const { StatisticsOverviewService } = require('../dist/service/statistics-overview.service');
const { OverviewSummaryService } = require('../dist/service/overview-summary.service');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';
const timezone = 'Asia/Bangkok';
const rounds = Math.max(3, Number(process.env.BENCHMARK_ROUNDS || 7));
const compositeOnly = process.env.BENCHMARK_COMPOSITE_ONLY === '1';

function percentile(values, ratio) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1)];
}

async function timed(operation) {
  const start = process.hrtime.bigint();
  const value = await operation();
  return { value, ms: Number(process.hrtime.bigint() - start) / 1e6 };
}

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const date = process.env.BENCHMARK_DATE || moment.tz(timezone).subtract(1, 'day').format('YYYY-MM-DD');
    const from = process.env.BENCHMARK_FROM || date;
    const to = process.env.BENCHMARK_TO || date;
    const localFrom = moment.tz(from, timezone).format('DD-MM-YYYY');
    const localTo = moment.tz(to, timezone).format('DD-MM-YYYY');
    const dayCount = moment.tz(to, timezone).startOf('day').diff(moment.tz(from, timezone).startOf('day'), 'days') + 1;
    const query = { startDate: `${localFrom} 00:00`, stopDate: `${localTo} 23:59`, groupBy: dayCount === 1 ? 'hour' : dayCount <= 31 ? 'day' : 'month' };
    const rawTimes = [];
    const compositeTimes = [];
    let expectedTotal = null;
    let sourceMode = '';
    for (let round = 0; round < rounds; round += 1) {
      const asOf = new Date().toISOString();
      const raw = compositeOnly ? null : await timed(() => Promise.all([
          Report3DQueryService.getSummary({ ...query, asOf }),
          Report3DQueryService.getVehicleClassSummary({ ...query, asOf }),
          Report3DQueryService.getMeasurementStatistics({ ...query, asOf }),
          OverviewSummaryService.getOverviewDashboardSummary({ ...query, asOf }),
        ]));
      const composite = await timed(() => StatisticsOverviewService.getStatisticsOverview({ ...query, asOf }));
      expectedTotal = raw ? raw.value[0].total : composite.value.report.total;
      sourceMode = composite.value.source.mode;
      assert.strictEqual(composite.value.report.total, expectedTotal, 'composite report total must equal raw total');
      assert.strictEqual(composite.value.vehicleClasses.total, expectedTotal, 'composite class total must equal raw total');
      assert.strictEqual(composite.value.measurements.total, expectedTotal, 'composite measurement total must equal raw total');
      if (raw) rawTimes.push(raw.ms);
      compositeTimes.push(composite.ms);
    }
    const stats = (values) => ({
      medianMs: Number(percentile(values, 0.5).toFixed(2)),
      p95Ms: Number(percentile(values, 0.95).toFixed(2)),
      minMs: Number(Math.min(...values).toFixed(2)),
      maxMs: Number(Math.max(...values).toFixed(2)),
    });
    console.log(JSON.stringify({
      mode: 'read-only-benchmark',
      timezone,
      range: { from, to, dayCount },
      rounds,
      total: expectedTotal,
      sourceMode,
      rawParallel: rawTimes.length ? stats(rawTimes) : null,
      composite: stats(compositeTimes),
    }, null, 2));
  } catch (error) {
    console.error(`STATISTICS_OVERVIEW_BENCHMARK_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
})();
