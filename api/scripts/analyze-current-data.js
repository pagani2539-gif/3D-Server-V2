const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const valueAfter = (flag) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
};
const outputPath = valueAfter('--output');
const sinceValue = valueAfter('--since');
const sinceDate = sinceValue ? new Date(sinceValue) : null;
if (sinceValue && !Number.isFinite(sinceDate.getTime())) throw new Error(`Invalid --since value: ${sinceValue}`);

const percentile = (values, ratio) => {
    const sorted = values.filter(Number.isFinite).sort((left, right) => left - right);
    if (!sorted.length) return null;
    return sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)];
};
const distribution = (values) => ({
    count: values.filter(Number.isFinite).length,
    median: percentile(values, 0.5),
    p95: percentile(values, 0.95),
    max: values.filter(Number.isFinite).length ? Math.max(...values.filter(Number.isFinite)) : null,
});
const ratio = (count, total) => total ? Number(((count / total) * 100).toFixed(2)) : 0;

async function run() {
    const { database } = require('../dist/config/database');
    const { Transaction3DModel } = require('../dist/model/transaction-3d.model');
    const { LPRModel } = require('../dist/model/lpr.model');
    const { PCDModel } = require('../dist/model/pcd.model');
    const { OverviewTransactionLinkModel } = require('../dist/model/overview-transaction-link.model');
    const { SensorLaneStateModel } = require('../dist/model/sensor-lane-state.model');
    const { TransactionProcessingRunModel } = require('../dist/model/transaction-processing-run.model');
    const mongoose = require('mongoose');
    await database;

    const now = new Date();
    const windowFrom = sinceDate || new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const [total, windowCount, last7d, latest, lprTotal, pcdTotal, overviewTotal, qualityRows, laneRows, newFieldCoverage, duplicateRows, sensorLanes, processingRows] = await Promise.all([
        Transaction3DModel.countDocuments({}).exec(),
        Transaction3DModel.countDocuments({ timestamp: { $gte: windowFrom } }).exec(),
        Transaction3DModel.countDocuments({ timestamp: { $gte: weekAgo } }).exec(),
        Transaction3DModel.findOne({}).sort({ timestamp: -1 }).select({ timestamp: 1, lane: 1 }).lean().exec(),
        LPRModel.countDocuments({ status: { $ne: 'discarded' } }).exec(),
        PCDModel.countDocuments({ status: { $ne: 'discarded' } }).exec(),
        OverviewTransactionLinkModel.countDocuments({}).exec(),
        Transaction3DModel.aggregate([
            { $match: { timestamp: { $gte: windowFrom } } },
            { $group: {
                _id: null,
                withLpr: { $sum: { $cond: [{ $and: [{ $ne: ['$pathImage', null] }, { $ne: ['$pathImage', ''] }] }, 1, 0] } },
                withPcd: { $sum: { $cond: [{ $or: [{ $and: [{ $ne: ['$pathPCD', null] }, { $ne: ['$pathPCD', ''] }] }, { $and: [{ $ne: ['$pathPCDImage', null] }, { $ne: ['$pathPCDImage', ''] }] }] }, 1, 0] } },
                withOcr: { $sum: { $cond: [{ $and: [{ $ne: ['$license_plate', null] }, { $ne: ['$license_plate', ''] }] }, 1, 0] } },
            } },
        ]).exec(),
        Transaction3DModel.aggregate([
            { $match: { timestamp: { $gte: windowFrom } } },
            { $group: { _id: '$lane', count: { $sum: 1 }, averageSpeed: { $avg: '$speed' }, latestAt: { $max: '$timestamp' } } },
            { $sort: { _id: 1 } },
        ]).exec(),
        Transaction3DModel.aggregate([
            { $match: { timestamp: { $gte: windowFrom } } },
            { $group: {
                _id: null,
                gap: { $sum: { $cond: [{ $ne: [{ $type: '$gap' }, 'missing'] }, 1, 0] } },
                headway: { $sum: { $cond: [{ $ne: [{ $type: '$headway' }, 'missing'] }, 1, 0] } },
                occupancy: { $sum: { $cond: [{ $ne: [{ $type: '$occupancy' }, 'missing'] }, 1, 0] } },
                sensorAttributes: { $sum: { $cond: [{ $ne: [{ $type: '$sensorAttributes' }, 'missing'] }, 1, 0] } },
            } },
        ]).exec(),
        Transaction3DModel.aggregate([
            { $match: { timestamp: { $gte: windowFrom } } },
            { $group: { _id: { stationId: '$stationId', lane: '$lane', id: '$id_vehicle', timestamp: '$timestamp' }, count: { $sum: 1 } } },
            { $match: { count: { $gt: 1 } } },
            { $group: { _id: null, duplicateGroups: { $sum: 1 }, duplicateDocuments: { $sum: '$count' } } },
        ]).exec(),
        SensorLaneStateModel.find({}).sort({ lane: 1 }).select({ lane: 1, connectionStatus: 1, lastHeartbeatAt: 1, lastTransitAt: 1, receivedEvents: 1, discardedTransits: 1, parseErrors: 1 }).lean().exec(),
        TransactionProcessingRunModel.aggregate([
            { $match: { createdAt: { $gte: windowFrom } } },
            { $group: { _id: '$state', count: { $sum: 1 }, retries: { $sum: '$retryCount' } } },
            { $sort: { _id: 1 } },
        ]).exec(),
    ]);

    const quality = qualityRows[0] || { withLpr: 0, withPcd: 0, withOcr: 0 };
    const sample = await Transaction3DModel.find({ timestamp: { $gte: weekAgo } }).select({ timestamp: 1, stamp: 1 }).limit(100000).lean().exec();
    const stampLag = sample.map((item) => new Date(item.timestamp).getTime() - new Date(item.stamp).getTime());
    const summary = {
        contractVersion: 'current-data-analysis.v2',
        generatedAt: now.toISOString(),
        privacy: 'Aggregate metrics only; no plate numbers or image paths are included',
        window: { from: windowFrom.toISOString(), to: now.toISOString() },
        transactions: { total, windowCount, last7d, latestAt: latest && latest.timestamp || null, latestLane: latest && latest.lane },
        artifacts: { activeLprRecords: lprTotal, activePcdRecords: pcdTotal, overviewLinks: overviewTotal },
        qualityWindow: {
            withLpr: { count: quality.withLpr, ratePercent: ratio(quality.withLpr, windowCount) },
            withPcd: { count: quality.withPcd, ratePercent: ratio(quality.withPcd, windowCount) },
            withOcr: { count: quality.withOcr, ratePercent: ratio(quality.withOcr, windowCount) },
        },
        lanesWindow: laneRows.map((item) => ({ lane: item._id, count: item.count, averageSpeed: item.averageSpeed, latestAt: item.latestAt })),
        newSensorFieldCoverageWindow: newFieldCoverage[0] || { gap: 0, headway: 0, occupancy: 0, sensorAttributes: 0 },
        duplicateAuditWindow: duplicateRows[0] || { duplicateGroups: 0, duplicateDocuments: 0 },
        sensorLanes,
        processing: processingRows.reduce((result, item) => { result[item._id] = { count: item.count, retries: item.retries }; return result; }, {}),
        transactionTimestampMinusSensorStampMs: distribution(stampLag),
    };

    const serialized = `${JSON.stringify(summary, null, 2)}\n`;
    if (outputPath) {
        const repositoryRoot = path.resolve(__dirname, '..', '..');
        const allowedRoot = path.resolve(repositoryRoot, 'docs', 'runtime-analysis');
        const resolvedOutput = path.resolve(outputPath);
        if (resolvedOutput !== allowedRoot && !resolvedOutput.startsWith(`${allowedRoot}${path.sep}`)) throw new Error(`Output must stay under ${allowedRoot}`);
        fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
        fs.writeFileSync(resolvedOutput, serialized, 'utf8');
    }
    process.stdout.write(serialized);
    await mongoose.disconnect();
}

run().catch((error) => {
    process.stderr.write(`${error && error.stack ? error.stack : error}\n`);
    process.exitCode = 1;
});
