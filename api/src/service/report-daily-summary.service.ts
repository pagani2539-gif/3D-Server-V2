import moment from 'moment-timezone';
import { OverviewTransactionLinkModel } from '../model/overview-transaction-link.model';
import { ReportDailySummaryModel, ReportDailySummaryRunModel } from '../model/report-daily-summary.model';
import { Transaction3DModel } from '../model/transaction-3d.model';

const TIMEZONE = 'Asia/Bangkok';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const overviewCollection = OverviewTransactionLinkModel.collection.name;

const metricAccumulator = (name: string, field: string) => ({
    [`${name}Sum`]: { $sum: { $cond: ['$measurementComplete', `$${field}`, 0] } },
    [`${name}Min`]: { $min: { $cond: ['$measurementComplete', `$${field}`, null] } },
    [`${name}Max`]: { $max: { $cond: ['$measurementComplete', `$${field}`, null] } },
});

const correlationAccumulator = () => ({
    correlationCount: { $sum: { $cond: ['$measurementComplete', 1, 0] } },
    speedSquaredSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementSpeedKmh', '$measurementSpeedKmh'] }, 0] } },
    lengthSquaredSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementLengthMm', '$measurementLengthMm'] }, 0] } },
    widthSquaredSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementWidthMm', '$measurementWidthMm'] }, 0] } },
    heightSquaredSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementHeightMm', '$measurementHeightMm'] }, 0] } },
    speedLengthSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementSpeedKmh', '$measurementLengthMm'] }, 0] } },
    speedWidthSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementSpeedKmh', '$measurementWidthMm'] }, 0] } },
    speedHeightSum: { $sum: { $cond: ['$measurementComplete', { $multiply: ['$measurementSpeedKmh', '$measurementHeightMm'] }, 0] } },
});

const buildPipeline = (date: string) => {
    const start = moment.tz(date, 'YYYY-MM-DD', TIMEZONE).startOf('day').toDate();
    const stop = moment.tz(date, 'YYYY-MM-DD', TIMEZONE).add(1, 'day').startOf('day').toDate();
    return [
        {
            $match: {
                $or: [
                    { timestamp: { $gte: start, $lt: stop } },
                    { timestamp: { $exists: false }, stamp: { $gte: start, $lt: stop } },
                ],
            },
        },
        {
            $lookup: {
                from: overviewCollection,
                localField: '_id',
                foreignField: 'transactionId',
                as: 'overviewLinks',
            },
        },
        {
            $addFields: {
                localTime: { $ifNull: ['$timestamp', '$stamp'] },
                stationValue: { $convert: { input: { $ifNull: ['$stationId', '$station'] }, to: 'string', onError: 'unknown', onNull: 'unknown' } },
                laneValue: { $convert: { input: '$lane', to: 'string', onError: 'unknown', onNull: 'unknown' } },
                overviewRequired: { $ifNull: ['$overviewExpected', true] },
                hasOverview: { $or: [{ $and: [{ $ne: ['$pathOverviewImage', null] }, { $ne: ['$pathOverviewImage', ''] }] }, { $gt: [{ $size: '$overviewLinks' }, 0] }] },
                hasPcd: { $or: [{ $and: [{ $ne: ['$pathPCD', null] }, { $ne: ['$pathPCD', ''] }] }, { $and: [{ $ne: ['$pathPCDImage', null] }, { $ne: ['$pathPCDImage', ''] }] }] },
                hasLpr: { $and: [{ $ne: ['$pathImage', null] }, { $ne: ['$pathImage', ''] }] },
                hasOcr: { $and: [{ $ne: ['$license_plate', null] }, { $ne: ['$license_plate', ''] }] },
                hasProvince: { $and: [{ $ne: ['$province', null] }, { $ne: ['$province', ''] }] },
                hasDetailedClass: {
                    $or: [
                        { $and: [{ $ne: ['$detailedClassCode', null] }, { $ne: ['$detailedClassCode', ''] }] },
                        { $and: [{ $ne: ['$detailedClassName', null] }, { $ne: ['$detailedClassName', ''] }] },
                        { $and: [{ $ne: ['$pcdClassCmk', null] }, { $ne: ['$pcdClassCmk', ''] }] },
                        { $and: [{ $ne: ['$pcdClassName', null] }, { $ne: ['$pcdClassName', ''] }] },
                    ],
                },
                hasLegacyClass: { $and: [{ $ne: ['$typeCar', null] }, { $ne: ['$typeCar', ''] }] },
                measurementLengthMm: { $convert: { input: '$long', to: 'double', onError: null, onNull: null } },
                measurementWidthMm: { $convert: { input: '$width', to: 'double', onError: null, onNull: null } },
                measurementHeightMm: { $convert: { input: '$hight', to: 'double', onError: null, onNull: null } },
                measurementSpeedKmh: { $convert: { input: '$speed', to: 'double', onError: null, onNull: null } },
            },
        },
        {
            $addFields: {
                lprCompleteFlag: { $and: ['$hasLpr', '$hasOcr', '$hasProvince'] },
                lprPartialFlag: { $or: ['$hasOcr', '$hasProvince'] },
                transactionCompleteFlag: { $and: ['$hasPcd', '$hasLpr', '$hasOcr'] },
                needsReviewFlag: { $or: [{ $not: ['$hasPcd'] }, { $not: ['$hasLpr'] }, { $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, { $not: ['$hasOcr'] }, { $not: ['$hasProvince'] }] },
                classSource: { $cond: ['$hasDetailedClass', 'detailed', { $cond: ['$hasLegacyClass', 'legacy', 'unknown'] }] },
                classCode: {
                    $cond: [
                        '$hasDetailedClass',
                        { $ifNull: [{ $cond: [{ $ne: ['$detailedClassCode', ''] }, '$detailedClassCode', '$pcdClassCmk'] }, ''] },
                        { $ifNull: ['$typeCar', ''] },
                    ],
                },
                className: {
                    $cond: [
                        '$hasDetailedClass',
                        { $ifNull: [{ $cond: [{ $ne: ['$detailedClassName', ''] }, '$detailedClassName', '$pcdClassName'] }, 'Unknown vehicle class'] },
                        { $cond: ['$hasLegacyClass', { $concat: ['Legacy class ', '$typeCar'] }, 'Unknown vehicle class'] },
                    ],
                },
                classGroup: { $cond: ['$hasDetailedClass', { $ifNull: ['$detailedClassGroup', 'unknown'] }, { $cond: ['$hasLegacyClass', 'legacy', 'unknown'] }] },
                hasValidSpeed: { $and: [{ $ne: ['$measurementSpeedKmh', null] }, { $gte: ['$measurementSpeedKmh', 0] }] },
                measurementHasNegative: { $or: [{ $lt: ['$measurementLengthMm', 0] }, { $lt: ['$measurementWidthMm', 0] }, { $lt: ['$measurementHeightMm', 0] }, { $lt: ['$measurementSpeedKmh', 0] }] },
                measurementHasZero: { $or: [{ $eq: ['$measurementLengthMm', 0] }, { $eq: ['$measurementWidthMm', 0] }, { $eq: ['$measurementHeightMm', 0] }, { $eq: ['$measurementSpeedKmh', 0] }] },
                measurementComplete: { $and: [{ $gt: ['$measurementLengthMm', 0] }, { $gt: ['$measurementWidthMm', 0] }, { $gt: ['$measurementHeightMm', 0] }, { $gt: ['$measurementSpeedKmh', 0] }] },
            },
        },
        {
            $group: {
                _id: {
                    hour: { $hour: { date: '$localTime', timezone: TIMEZONE } },
                    stationId: '$stationValue',
                    lane: '$laneValue',
                    classSource: '$classSource',
                    classCode: '$classCode',
                    className: '$className',
                    classNameTh: { $ifNull: ['$detailedClassNameTh', ''] },
                    classGroup: '$classGroup',
                    legacyType: { $cond: ['$hasLegacyClass', { $ifNull: ['$typeCar', ''] }, ''] },
                },
                count: { $sum: 1 },
                lprComplete: { $sum: { $cond: ['$lprCompleteFlag', 1, 0] } },
                lprIncomplete: { $sum: { $cond: [{ $and: [{ $not: ['$lprCompleteFlag'] }, '$lprPartialFlag'] }, 1, 0] } },
                lprNotRead: { $sum: { $cond: [{ $not: ['$lprPartialFlag'] }, 1, 0] } },
                transactionComplete: { $sum: { $cond: ['$transactionCompleteFlag', 1, 0] } },
                needsReview: { $sum: { $cond: ['$needsReviewFlag', 1, 0] } },
                missingPcd: { $sum: { $cond: ['$hasPcd', 0, 1] } },
                missingLpr: { $sum: { $cond: ['$hasLpr', 0, 1] } },
                missingOverview: { $sum: { $cond: [{ $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, 1, 0] } },
                missingOcr: { $sum: { $cond: ['$hasOcr', 0, 1] } },
                missingProvince: { $sum: { $cond: ['$hasProvince', 0, 1] } },
                speedTotal: { $sum: { $cond: ['$hasValidSpeed', '$measurementSpeedKmh', 0] } },
                speedCount: { $sum: { $cond: ['$hasValidSpeed', 1, 0] } },
                latest: { $max: '$localTime' },
                measurementCompleteCount: { $sum: { $cond: ['$measurementComplete', 1, 0] } },
                measurementZeroCount: { $sum: { $cond: [{ $and: [{ $not: ['$measurementComplete'] }, { $not: ['$measurementHasNegative'] }, '$measurementHasZero'] }, 1, 0] } },
                measurementInvalidCount: { $sum: { $cond: [{ $and: [{ $not: ['$measurementComplete'] }, '$measurementHasNegative'] }, 1, 0] } },
                ...metricAccumulator('length', 'measurementLengthMm'),
                ...metricAccumulator('width', 'measurementWidthMm'),
                ...metricAccumulator('height', 'measurementHeightMm'),
                ...metricAccumulator('speed', 'measurementSpeedKmh'),
                ...correlationAccumulator(),
            },
        },
    ];
};

const materializeDay = async (date: string) => {
    if (!DATE_PATTERN.test(date) || !moment.tz(date, 'YYYY-MM-DD', true, TIMEZONE).isValid()) {
        throw new Error('date must use YYYY-MM-DD');
    }
    const today = moment.tz(TIMEZONE).startOf('day');
    if (!moment.tz(date, 'YYYY-MM-DD', TIMEZONE).startOf('day').isBefore(today)) {
        throw new Error('daily summaries can only be materialized for closed Bangkok days');
    }

    const startedAt = new Date();
    const generationId = `${date}:${startedAt.getTime()}`;
    await ReportDailySummaryRunModel.updateOne(
        { date },
        { $set: { date, status: 'running', generationId, sourceCount: 0, summaryCount: 0, startedAt, completedAt: null, error: '', contractVersion: 'daily-summary.v1' } },
        { upsert: true },
    ).exec();

    try {
        const groups: any[] = await Transaction3DModel.aggregate(buildPipeline(date)).allowDiskUse(true).exec();
        const refreshedAt = new Date();
        const operations = groups.map((group: any) => {
            const identity = group._id || {};
            const identityKey = [
                identity.hour, identity.stationId, identity.lane, identity.classSource,
                identity.classCode, identity.className, identity.classNameTh, identity.classGroup,
                identity.legacyType,
            ].map((value) => encodeURIComponent(String(value === undefined || value === null ? '' : value))).join('|');
            const measurementComplete = Number(group.measurementCompleteCount || 0);
            const measurementZero = Number(group.measurementZeroCount || 0);
            const measurementInvalid = Number(group.measurementInvalidCount || 0);
            const count = Number(group.count || 0);
            const summary = {
                date,
                identityKey,
                hour: Number(identity.hour || 0),
                stationId: String(identity.stationId || 'unknown'),
                lane: String(identity.lane || 'unknown'),
                classSource: String(identity.classSource || 'unknown'),
                classCode: String(identity.classCode || ''),
                className: String(identity.className || 'Unknown vehicle class'),
                classNameTh: String(identity.classNameTh || ''),
                classGroup: String(identity.classGroup || 'unknown'),
                legacyType: String(identity.legacyType || ''),
                count,
                lprComplete: Number(group.lprComplete || 0),
                lprIncomplete: Number(group.lprIncomplete || 0),
                lprNotRead: Number(group.lprNotRead || 0),
                transactionComplete: Number(group.transactionComplete || 0),
                needsReview: Number(group.needsReview || 0),
                missingPcd: Number(group.missingPcd || 0),
                missingLpr: Number(group.missingLpr || 0),
                missingOverview: Number(group.missingOverview || 0),
                missingOcr: Number(group.missingOcr || 0),
                missingProvince: Number(group.missingProvince || 0),
                speedTotal: Number(group.speedTotal || 0),
                speedCount: Number(group.speedCount || 0),
                latest: group.latest || null,
                measurement: {
                    total: count,
                    complete: measurementComplete,
                    zero: measurementZero,
                    invalid: measurementInvalid,
                    missing: count - measurementComplete - measurementZero - measurementInvalid,
                    length: { sum: Number(group.lengthSum || 0), min: group.lengthMin, max: group.lengthMax },
                    width: { sum: Number(group.widthSum || 0), min: group.widthMin, max: group.widthMax },
                    height: { sum: Number(group.heightSum || 0), min: group.heightMin, max: group.heightMax },
                    speed: { sum: Number(group.speedSum || 0), min: group.speedMin, max: group.speedMax },
                    correlation: {
                        count: Number(group.correlationCount || 0),
                        speedSquaredSum: Number(group.speedSquaredSum || 0),
                        lengthSquaredSum: Number(group.lengthSquaredSum || 0),
                        widthSquaredSum: Number(group.widthSquaredSum || 0),
                        heightSquaredSum: Number(group.heightSquaredSum || 0),
                        speedLengthSum: Number(group.speedLengthSum || 0),
                        speedWidthSum: Number(group.speedWidthSum || 0),
                        speedHeightSum: Number(group.speedHeightSum || 0),
                    },
                },
                generationId,
                refreshedAt,
            };
            return {
                updateOne: {
                    filter: { date, identityKey },
                    update: { $set: summary },
                    upsert: true,
                },
            };
        });

        if (operations.length) await ReportDailySummaryModel.bulkWrite(operations, { ordered: false });
        await ReportDailySummaryModel.deleteMany({ date, generationId: { $ne: generationId } }).exec();
        const sourceCount = groups.reduce((total: number, group: any) => total + Number(group.count || 0), 0);
        await ReportDailySummaryRunModel.updateOne(
            { date, generationId },
            { $set: { status: 'complete', sourceCount, summaryCount: groups.length, completedAt: new Date(), error: '' } },
        ).exec();
        return { date, generationId, sourceCount, summaryCount: groups.length, refreshedAt };
    } catch (error) {
        await ReportDailySummaryRunModel.updateOne(
            { date, generationId },
            { $set: { status: 'failed', completedAt: new Date(), error: error instanceof Error ? error.message : String(error) } },
        ).exec();
        throw error;
    }
};

const materializePreviousClosedDay = () => materializeDay(moment.tz(TIMEZONE).subtract(1, 'day').format('YYYY-MM-DD'));

export const ReportDailySummaryService = {
    materializeDay,
    materializePreviousClosedDay,
};
