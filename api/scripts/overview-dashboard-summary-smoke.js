const assert = require('assert');
const mongoose = require('mongoose');
const { OverviewSummaryService } = require('../dist/service/overview-summary.service');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const result = await OverviewSummaryService.getOverviewDashboardSummary({
      startDate: '30-07-2026 00:00',
      stopDate: '30-07-2026 23:59',
    });
    assert.strictEqual(result.contractVersion, 'overview.v1');
    assert.ok(result.window && result.kpis && result.traffic && result.quality);
    assert.strictEqual(result.kpis.totalRecords, result.traffic.hourly.reduce((sum, item) => sum + Number(item.count || 0), 0));
    assert.strictEqual(result.kpis.totalRecords, result.lanes.reduce((sum, item) => sum + Number(item.count || 0), 0));
    assert.ok(result.kpis.transactionComplete.rate >= 0 && result.kpis.transactionComplete.rate <= 100);
    assert.ok(result.kpis.lprReadComplete.rate >= 0 && result.kpis.lprReadComplete.rate <= 100);
    assert.ok(result.kpis.needsReview.rate >= 0 && result.kpis.needsReview.rate <= 100);
    console.log(JSON.stringify({
      contractVersion: result.contractVersion,
      total: result.kpis.totalRecords,
      activeLanes: result.kpis.activeLaneCount,
      configuredLanes: result.kpis.configuredLaneCount,
      latestDataAt: result.freshness.latestDataAt,
    }, null, 2));
    await mongoose.disconnect();
  } catch (error) {
    console.error(`OVERVIEW_DASHBOARD_SUMMARY_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  }
})();
