const assert = require('assert');
const mongoose = require('mongoose');

const detailedCodes = new Set([
  '0', '1', '2', '3', '100', '200', '220', '240', '250', '270', '290', '300', '350',
  '400', '401', '402', '403', '450', '451', '453', '500', '501', '502', '510', '511',
  '512', '520', '521', '523', '524', '525', '526', '527', '528',
]);

const limit = Math.max(1, Math.min(10000, Number(process.env.VEHICLE_AUDIT_LIMIT || 1000)));
const host = process.env.MONGO_HOST || 'localhost';
const port = process.env.MONGO_PORT || '27017';
const database = process.env.MONGO_DB || '3d';

const increment = (map, key) => {
  const normalized = key === undefined || key === null || String(key).trim() === '' ? 'missing' : String(key).trim();
  map[normalized] = (map[normalized] || 0) + 1;
};

(async () => {
  try {
    await mongoose.connect(`mongodb://${host}:${port}/${database}`, { useNewUrlParser: true, useUnifiedTopology: true });
    const db = mongoose.connection.db;
    const collection = db.collection('transaction_3ds');
    const settings = await db.collection('setting-devices').find({}, { projection: { _id: 0, lane: 1, class_id: 1, detailed_class_code: 1 } }).toArray();
    const total = await collection.countDocuments();
    const rows = await collection.find({}, {
      projection: {
        _id: 0,
        id_vehicle: 1,
        lane: 1,
        typeCar: 1,
        sourceClassification: 1,
        sourceClassName: 1,
        pcdClassCmk: 1,
        pcdClassName: 1,
        detailedClassCode: 1,
        detailedClassName: 1,
        sourceDirection: 1,
        pcdDirection: 1,
        expectedDirection: 1,
        directionStatus: 1,
        wrongWayCandidate: 1,
        timestamp: 1,
      },
    }).sort({ timestamp: -1 }).limit(limit).toArray();

    const byDetailedCode = {};
    const byTypeCar = {};
    const byPair = {};
    const byDirection = {};
    const byDirectionStatus = {};
    let wrongWayCount = 0;
    const mismatches = [];
    const unknownCodes = {};
    rows.forEach((row) => {
      increment(byDetailedCode, row.detailedClassCode);
      increment(byTypeCar, row.typeCar);
      increment(byPair, `${row.typeCar || 'missing'} -> ${row.detailedClassCode || 'missing'}`);
      increment(byDirection, row.sourceDirection);
      increment(byDirectionStatus, row.directionStatus);
      if (row.wrongWayCandidate === true) wrongWayCount += 1;
      if (row.detailedClassCode && !detailedCodes.has(String(row.detailedClassCode))) increment(unknownCodes, row.detailedClassCode);
      if (row.sourceClassification && row.pcdClassCmk && String(row.sourceClassification) !== String(row.pcdClassCmk)) {
        mismatches.push({
          id: row.id_vehicle,
          lane: row.lane,
          sourceClassification: row.sourceClassification,
          pcdClassCmk: row.pcdClassCmk,
          sourceClassName: row.sourceClassName,
          pcdClassName: row.pcdClassName,
        });
      }
    });

    assert.ok(Array.isArray(settings));
    console.log(JSON.stringify({
      database,
      totalTransactions: total,
      auditedTransactions: rows.length,
      laneSettings: settings,
      counts: { byDetailedCode, byTypeCar, byTypePair: byPair, byDirection, byDirectionStatus, wrongWayCount },
      unknownDetailedCodes: unknownCodes,
      sourcePcdMismatches: { count: mismatches.length, sample: mismatches.slice(0, 20) },
      note: 'Read-only audit. It does not update MongoDB or change lane/WIM settings.',
    }, null, 2));
    await mongoose.disconnect();
  } catch (error) {
    console.error(`VEHICLE_AUDIT_FAILED: ${error.message}`);
    process.exitCode = 1;
  }
})();
