const assert = require('assert');
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const { ReportDailySummaryService } = require('../dist/service/report-daily-summary.service');
const { Report3DQueryService } = require('../dist/service/report3d-query.service');
const { ReportDailySummaryModel, ReportDailySummaryRunModel } = require('../dist/model/report-daily-summary.model');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';
const timezone = 'Asia/Bangkok';

function argument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

function dateRange() {
  const single = argument('--date');
  const from = single || argument('--from') || moment.tz(timezone).subtract(1, 'day').format('YYYY-MM-DD');
  const to = single || argument('--to') || from;
  assert(moment.tz(from, 'YYYY-MM-DD', true, timezone).isValid(), '--from/--date must use YYYY-MM-DD');
  assert(moment.tz(to, 'YYYY-MM-DD', true, timezone).isValid(), '--to must use YYYY-MM-DD');
  assert(moment.tz(from, timezone).isSameOrBefore(moment.tz(to, timezone), 'day'), '--from must not be after --to');
  const dates = [];
  for (const day = moment.tz(from, timezone).startOf('day'); day.isSameOrBefore(moment.tz(to, timezone).startOf('day'), 'day'); day.add(1, 'day')) {
    dates.push(day.format('YYYY-MM-DD'));
  }
  return dates;
}

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const results = [];
    for (const date of dateRange()) {
      const started = process.hrtime.bigint();
      const materialized = await ReportDailySummaryService.materializeDay(date);
      const [raw, run, derived] = await Promise.all([
        Report3DQueryService.getSummary({
          startDate: `${moment.tz(date, timezone).format('DD-MM-YYYY')} 00:00`,
          stopDate: `${moment.tz(date, timezone).format('DD-MM-YYYY')} 23:59`,
        }),
        ReportDailySummaryRunModel.findOne({ date }).lean().exec(),
        ReportDailySummaryModel.aggregate([{ $match: { date } }, { $group: { _id: null, total: { $sum: '$count' } } }]).exec(),
      ]);
      const derivedTotal = derived[0] ? Number(derived[0].total || 0) : 0;
      assert(run && run.status === 'complete', `${date}: manifest must be complete`);
      assert.strictEqual(derivedTotal, raw.total, `${date}: derived total must equal raw total`);
      assert.strictEqual(Number(run.sourceCount || 0), raw.total, `${date}: manifest source total must equal raw total`);
      results.push({
        ...materialized,
        parity: { rawTotal: raw.total, derivedTotal, passed: true },
        durationMs: Number(process.hrtime.bigint() - started) / 1e6,
      });
    }
    console.log(JSON.stringify({
      mode: 'derived-collection-write-only',
      sourceCollectionMutated: false,
      timezone,
      results,
    }, null, 2));
  } catch (error) {
    console.error(`DAILY_STATISTICS_MATERIALIZATION_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
})();
