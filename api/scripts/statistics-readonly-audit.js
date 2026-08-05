const assert = require('assert');
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const { Report3DQueryService } = require('../dist/service/report3d-query.service');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';
const timezone = 'Asia/Bangkok';

const sum = (items, field) => (items || []).reduce((total, item) => total + Number(item[field] || 0), 0);

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const asOf = new Date().toISOString();
    const localDay = moment.tz(asOf, timezone).format('DD-MM-YYYY');
    const query = {
      startDate: `${localDay} 00:00`,
      stopDate: `${localDay} 23:59`,
      asOf,
    };
    const multiDayQuery = {
      ...query,
      startDate: `${moment.tz(asOf, timezone).subtract(2, 'days').format('DD-MM-YYYY')} 00:00`,
    };
    const [summary, classes, measurements, multiDaySummary] = await Promise.all([
      Report3DQueryService.getSummary(query),
      Report3DQueryService.getVehicleClassSummary(query),
      Report3DQueryService.getMeasurementStatistics({ ...query, groupBy: 'hour', comparePrevious: false }),
      Report3DQueryService.getSummary(multiDayQuery),
    ]);

    assert.strictEqual(sum(summary.daily, 'count'), summary.total, 'daily total must equal report total');
    assert.strictEqual(sum(summary.lanes, 'count'), summary.total, 'lane total must equal report total');
    assert.strictEqual(
      Number(summary.lpr.complete || 0) + Number(summary.lpr.incomplete || 0) + Number(summary.lpr.notRead || 0),
      summary.total,
      'LPR statuses must partition report total',
    );
    assert.strictEqual(sum(classes.groups, 'count'), classes.total, 'vehicle class groups must equal class total');
    assert.strictEqual(sum(classes.details, 'count'), classes.total, 'vehicle class details must equal class total');
    assert.strictEqual(classes.total, summary.total, 'vehicle class total must use the same snapshot as report total');
    assert.strictEqual(
      Number(measurements.complete || 0) + Number(measurements.issues.zero || 0) + Number(measurements.issues.missing || 0) + Number(measurements.issues.invalid || 0),
      measurements.total,
      'measurement statuses must partition measurement total',
    );
    assert.strictEqual(sum(measurements.trend, 'total'), measurements.total, 'measurement trend must equal measurement total');
    assert.strictEqual(sum(measurements.lanes, 'total'), measurements.total, 'measurement lanes must equal measurement total');
    assert.strictEqual(measurements.total, summary.total, 'measurement and report totals must use the same snapshot');
    assert.strictEqual(multiDaySummary.daily.length, 3, 'three-day query must include one bucket per calendar day');
    assert.strictEqual(sum(multiDaySummary.daily, 'count'), multiDaySummary.total, 'multi-day buckets must equal multi-day total');

    console.log(JSON.stringify({
      mode: 'read-only',
      timezone,
      asOf,
      date: localDay,
      total: summary.total,
      dailyBuckets: summary.daily.length,
      multiDay: {
        total: multiDaySummary.total,
        buckets: multiDaySummary.daily.map((item) => ({ date: item.date, count: item.count })),
      },
      lpr: summary.lpr,
      measurement: {
        complete: measurements.complete,
        zero: measurements.issues.zero,
        missing: measurements.issues.missing,
        invalid: measurements.issues.invalid,
        coverage: measurements.coverage,
      },
      vehicleClassGroups: classes.groups.length,
    }, null, 2));
  } catch (error) {
    console.error(`STATISTICS_READONLY_AUDIT_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
})();
