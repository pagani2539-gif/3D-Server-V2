const assert = require('assert');
const mongoose = require('mongoose');
const { Report3DQueryService } = require('../dist/service/report3d-query.service');

const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const result = await Report3DQueryService.getVehicleClassSummary({
      startDate: '01-07-2026 00:00',
      stopDate: '30-07-2026 23:59',
    });
    const groupTotal = result.groups.reduce((sum, item) => sum + item.count, 0);
    const detailTotal = result.details.reduce((sum, item) => sum + item.count, 0);
    assert.strictEqual(groupTotal, result.total);
    assert.strictEqual(detailTotal, result.total);
    assert.ok(result.groups.every((item) => item.percent >= 0 && item.percent <= 100));
    assert.ok(result.details.every((item) => item.key && item.group));
    console.log(JSON.stringify({
      total: result.total,
      groups: result.groups.map((item) => ({ group: item.group, count: item.count })),
      detailCount: result.details.length,
    }, null, 2));
    await mongoose.disconnect();
  } catch (error) {
    console.error(`VEHICLE_CLASS_SUMMARY_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  }
})();
