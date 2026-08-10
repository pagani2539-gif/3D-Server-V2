import moment from 'moment-timezone';
import { DateTimeService } from '../common/datetime-service';
import { OverviewTransactionLinkModel } from '../model/overview-transaction-link.model';
import { SettingDeviceModel } from '../model/setting-device.model';
import { Transaction3DModel } from '../model/transaction-3d.model';

const TIMEZONE = 'Asia/Bangkok';
const HOUR_MS = 60 * 60 * 1000;

const percentage = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;

const buildLane = (lane: string) => ({
    lane,
    count: 0,
    recentCount: 0,
    complete: 0,
    lprRead: 0,
    averageSpeed: null as number | null,
    completeness: 0,
    lprReadRate: 0,
    latest: 0,
});

const getOverviewSummary = async (doc: any) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const start = objectDate.startDate.toDate();
    const requestedEnd = objectDate.stopDate.clone().endOf('minute').toDate();
    const asOf = doc.asOf && Number.isFinite(new Date(doc.asOf).getTime()) ? new Date(doc.asOf) : new Date();
    const end = new Date(Math.min(asOf.getTime(), requestedEnd.getTime()));
    const referenceTime = end;
    const currentWindowStart = new Date(referenceTime.getTime() - HOUR_MS);
    const previousWindowStart = new Date(referenceTime.getTime() - (2 * HOUR_MS));
    const overviewCollection = OverviewTransactionLinkModel.collection.name;
    const reportDayStart = moment.tz(start, TIMEZONE).startOf('day');
    const reportDayEnd = moment.tz(end, TIMEZONE).startOf('day');
    const isSingleDayRange = reportDayStart.isSame(reportDayEnd, 'day');
    const previousDayStart = moment.tz(start, TIMEZONE).subtract(1, 'day').toDate();
    const previousDayEnd = moment.tz(end, TIMEZONE).subtract(1, 'day').toDate();
    const hasLaneFilter = doc.lane !== undefined && doc.lane !== null && doc.lane !== '';
    const laneFilter = hasLaneFilter ? Number(doc.lane) : NaN;
    const transactionMatch: any = { timestamp: { $gte: start, $lte: end } };
    const previousDayMatch: any = { timestamp: { $gte: previousDayStart, $lte: previousDayEnd } };
    if (hasLaneFilter && Number.isFinite(laneFilter)) {
        transactionMatch.lane = laneFilter;
        previousDayMatch.lane = laneFilter;
    }
    if (doc.stationId !== undefined && doc.stationId !== null && String(doc.stationId).trim()) {
        const stationId = String(doc.stationId).trim();
        const numericStationId = Number(stationId);
        const stationMatch = Number.isFinite(numericStationId) ? { $in: [stationId, numericStationId] } : stationId;
        transactionMatch.stationId = stationMatch;
        previousDayMatch.stationId = stationMatch;
    }

    const [facetResult, configuredLanes, previousDayCount] = await Promise.all([
        Transaction3DModel.aggregate([
            { $match: transactionMatch },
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
                    laneValue: { $cond: [{ $or: [{ $eq: ['$lane', null] }, { $eq: ['$lane', ''] }] }, 'unknown', '$lane'] },
                    typeValue: { $cond: [{ $or: [{ $eq: ['$typeCar', null] }, { $eq: ['$typeCar', ''] }] }, 'unknown', '$typeCar'] },
                    overviewRequired: { $ifNull: ['$overviewExpected', true] },
                    hasPcd: { $or: [{ $and: [{ $ne: ['$pathPCD', null] }, { $ne: ['$pathPCD', ''] }] }, { $and: [{ $ne: ['$pathPCDImage', null] }, { $ne: ['$pathPCDImage', ''] }] }] },
                    hasLpr: { $and: [{ $ne: ['$pathImage', null] }, { $ne: ['$pathImage', ''] }] },
                    hasOcr: { $and: [{ $ne: ['$license_plate', null] }, { $ne: ['$license_plate', ''] }] },
                    hasProvince: { $and: [{ $ne: ['$province', null] }, { $ne: ['$province', ''] }] },
                    hasOverview: { $or: [{ $and: [{ $ne: ['$pathOverviewImage', null] }, { $ne: ['$pathOverviewImage', ''] }] }, { $gt: [{ $size: '$overviewLinks' }, 0] }] },
                },
            },
            {
                $addFields: {
                    isComplete: { $and: ['$hasPcd', '$hasLpr', '$hasOcr'] },
                    isLprRead: { $and: ['$hasLpr', '$hasOcr', '$hasProvince'] },
                    hasValidSpeed: { $and: [{ $ne: ['$speed', null] }, { $gte: ['$speed', 0] }] },
                    needsReview: { $or: [{ $not: ['$hasPcd'] }, { $not: ['$hasLpr'] }, { $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, { $not: ['$hasOcr'] }, { $not: ['$hasProvince'] }] },
                    isRecent: { $and: [{ $gte: ['$timestamp', currentWindowStart] }, { $lte: ['$timestamp', referenceTime] }] },
                    isPreviousHour: { $and: [{ $gte: ['$timestamp', previousWindowStart] }, { $lt: ['$timestamp', currentWindowStart] }] },
                    localHour: { $hour: { date: '$timestamp', timezone: TIMEZONE } },
                },
            },
            {
                $facet: {
                    totals: [
                        {
                            $group: {
                                _id: null,
                                total: { $sum: 1 },
                                complete: { $sum: { $cond: ['$isComplete', 1, 0] } },
                                recentCount: { $sum: { $cond: ['$isRecent', 1, 0] } },
                                previousHourCount: { $sum: { $cond: ['$isPreviousHour', 1, 0] } },
                                speedTotal: { $sum: { $cond: ['$hasValidSpeed', '$speed', 0] } },
                                speedCount: { $sum: { $cond: ['$hasValidSpeed', 1, 0] } },
                                missingLpr: { $sum: { $cond: ['$hasLpr', 0, 1] } },
                                missingOverview: { $sum: { $cond: [{ $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, 1, 0] } },
                                missingPcd: { $sum: { $cond: ['$hasPcd', 0, 1] } },
                                missingOcr: { $sum: { $cond: ['$hasOcr', 0, 1] } },
                                missingProvince: { $sum: { $cond: ['$hasProvince', 0, 1] } },
                                lprRead: { $sum: { $cond: ['$isLprRead', 1, 0] } },
                                needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } },
                            },
                        },
                    ],
                    hourly: [
                        { $group: { _id: '$localHour', count: { $sum: 1 } } },
                        { $sort: { _id: 1 } },
                    ],
                    daily: [
                        {
                            $group: {
                                _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp', timezone: TIMEZONE } },
                                count: { $sum: 1 },
                                complete: { $sum: { $cond: ['$isComplete', 1, 0] } },
                                lprRead: { $sum: { $cond: ['$isLprRead', 1, 0] } },
                                needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } },
                            },
                        },
                        { $sort: { _id: 1 } },
                    ],
                    lanes: [
                        {
                            $group: {
                                _id: '$laneValue',
                                count: { $sum: 1 },
                                recentCount: { $sum: { $cond: ['$isRecent', 1, 0] } },
                                complete: { $sum: { $cond: ['$isComplete', 1, 0] } },
                                lprRead: { $sum: { $cond: ['$isLprRead', 1, 0] } },
                                speedTotal: { $sum: { $cond: ['$hasValidSpeed', '$speed', 0] } },
                                speedCount: { $sum: { $cond: ['$hasValidSpeed', 1, 0] } },
                                latest: { $max: '$timestamp' },
                            },
                        },
                    ],
                    vehicleTypes: [
                        { $group: { _id: '$typeValue', count: { $sum: 1 } } },
                        { $sort: { count: -1 } },
                    ],
                },
            },
        ]).allowDiskUse(true).exec(),
        SettingDeviceModel.find({}).select({ lane: 1 }).lean().exec(),
        isSingleDayRange ? Transaction3DModel.countDocuments(previousDayMatch).exec() : Promise.resolve(0),
    ]);

    const facet: any = facetResult[0] || {};
    const totals: any = facet.totals && facet.totals[0] ? facet.totals[0] : {};
    const total = Number(totals.total || 0);
    const complete = Number(totals.complete || 0);
    const recentCount = Number(totals.recentCount || 0);
    const previousHourCount = Number(totals.previousHourCount || 0);
    const speedTotal = Number(totals.speedTotal || 0);
    const speedCount = Number(totals.speedCount || 0);
    const hourly = Array.from({ length: 24 }, (_value, hour) => ({ hour, count: 0 }));
    (facet.hourly || []).forEach((item: any) => {
        const hour = Number(item._id);
        if (hour >= 0 && hour < 24) hourly[hour].count = Number(item.count || 0);
    });
    const dailyByDate = new Map<string, any>((facet.daily || []).map((item: any) => [String(item._id), {
        date: String(item._id),
        count: Number(item.count || 0),
        complete: Number(item.complete || 0),
        lprRead: Number(item.lprRead || 0),
        needsReview: Number(item.needsReview || 0),
    }]));
    const daily: any[] = [];
    for (const day = reportDayStart.clone(); day.isSameOrBefore(reportDayEnd, 'day'); day.add(1, 'day')) {
        const date = day.format('YYYY-MM-DD');
        daily.push(dailyByDate.get(date) || { date, count: 0, complete: 0, lprRead: 0, needsReview: 0 });
    }

    const configuredLaneSet = new Set<string>();
    (configuredLanes || []).forEach((item: any) => {
        if (item.lane !== undefined && item.lane !== null) configuredLaneSet.add(String(item.lane));
    });
    const laneMap = new Map<string, any>();
    configuredLaneSet.forEach((lane) => {
        if (!hasLaneFilter || lane === String(laneFilter)) laneMap.set(lane, buildLane(lane));
    });
    (facet.lanes || []).forEach((item: any) => {
        const lane = String(item._id || 'unknown');
        const count = Number(item.count || 0);
        const laneStats = {
            lane,
            count,
            recentCount: Number(item.recentCount || 0),
            complete: Number(item.complete || 0),
            lprRead: Number(item.lprRead || 0),
            averageSpeed: Number(item.speedCount || 0) ? Number(item.speedTotal || 0) / Number(item.speedCount) : null,
            completeness: percentage(Number(item.complete || 0), count),
            lprReadRate: percentage(Number(item.lprRead || 0), count),
            latest: item.latest ? new Date(item.latest).getTime() : 0,
        };
        laneMap.set(lane, laneStats);
    });
    const lanes = Array.from(laneMap.values()).sort((a, b) => a.lane.localeCompare(b.lane, 'th', { numeric: true }));

    const vehicleTypes = (facet.vehicleTypes || []).map((item: any) => ({ type: String(item._id || 'unknown'), count: Number(item.count || 0) }));
    const peak = hourly.reduce((best, item) => item.count > best.count ? item : best, hourly[0]);
    const trendPercent = previousHourCount ? Math.round(((recentCount - previousHourCount) / previousHourCount) * 100) : null;
    const activeLaneCount = lanes.filter((lane) => lane.count > 0).length;
    const yesterday = isSingleDayRange ? Number(previousDayCount || 0) : null;
    const changePercent = (base: number) => base ? Math.round(((total - base) / base) * 100) : null;
    const visibleConfiguredLaneCount = hasLaneFilter
        ? (configuredLaneSet.has(String(laneFilter)) ? 1 : 0)
        : configuredLaneSet.size;

    return {
        total,
        complete,
        incomplete: total - complete,
        completeness: percentage(complete, total),
        averageSpeed: speedCount ? speedTotal / speedCount : null,
        traffic: { recentCount, previousHourCount, trendPercent },
        comparison: {
            yesterday,
            // Retained as null for compatibility; the overview no longer reads a 7-day window.
            sevenDayAverage: null,
            todayVsYesterdayPercent: yesterday === null ? null : changePercent(yesterday),
            todayVsSevenDayPercent: null,
        },
        daily,
        hourly,
        peak,
        lanes,
        activeLaneCount,
        configuredLaneCount: visibleConfiguredLaneCount,
        vehicleTypes,
        quality: {
            missingLpr: Number(totals.missingLpr || 0),
            missingOverview: Number(totals.missingOverview || 0),
            missingPcd: Number(totals.missingPcd || 0),
            missingOcr: Number(totals.missingOcr || 0),
            missingProvince: Number(totals.missingProvince || 0),
            lprRead: Number(totals.lprRead || 0),
            lprReadRate: percentage(Number(totals.lprRead || 0), total),
            needsReview: Number(totals.needsReview || 0),
            needsReviewRate: percentage(Number(totals.needsReview || 0), total),
        },
        window: { start, end, timezone: TIMEZONE },
        refreshedAt: new Date().toISOString(),
    };
};

/*
 * Additive contract for the redesigned Overview screen.
 * Keep getOverviewSummary unchanged because the legacy client consumes its
 * response shape. This adapter gives the new client stable semantic sections
 * without changing Sensor TCP/XML, PCD HTTP, or Socket.IO behavior.
 */
const getOverviewDashboardSummary = async (doc: any) => {
    const summary = await getOverviewSummary(doc);
    const latestDataAt = (summary.lanes || [])
        .map((lane: any) => Number(lane.latest || 0))
        .filter((value: number) => value > 0)
        .reduce((latest: number, value: number) => Math.max(latest, value), 0);

    return {
        contractVersion: 'overview.v1',
        window: summary.window,
        freshness: {
            latestDataAt: latestDataAt ? new Date(latestDataAt).toISOString() : null,
            refreshedAt: summary.refreshedAt,
        },
        kpis: {
            totalRecords: summary.total,
            recentTraffic: summary.traffic,
            activeLaneCount: summary.activeLaneCount,
            configuredLaneCount: summary.configuredLaneCount,
            transactionComplete: {
                count: summary.complete,
                rate: summary.completeness,
                definition: 'PCD, LPR image and OCR plate are present',
            },
            lprReadComplete: {
                count: summary.quality.lprRead,
                rate: summary.quality.lprReadRate,
                definition: 'LPR image, OCR plate and province are present',
            },
            needsReview: {
                count: summary.quality.needsReview,
                rate: summary.quality.needsReviewRate,
                definition: 'At least one required evidence or field is missing',
            },
        },
        traffic: {
            hourly: summary.hourly,
            daily: summary.daily,
            peak: summary.peak,
            averageSpeed: summary.averageSpeed,
            comparison: summary.comparison,
        },
        vehicleClasses: {
            source: 'legacy-summary',
            items: summary.vehicleTypes,
            note: 'Detailed vehicle class data is provided by the additive vehicle-class-summary endpoint when available',
        },
        lanes: summary.lanes,
        quality: {
            totalNeedsReview: summary.quality.needsReview,
            totalNeedsReviewRate: summary.quality.needsReviewRate,
            issues: {
                missingLpr: summary.quality.missingLpr,
                missingOverview: summary.quality.missingOverview,
                missingPcd: summary.quality.missingPcd,
                missingOcr: summary.quality.missingOcr,
                missingProvince: summary.quality.missingProvince,
            },
            note: 'Issue counts can overlap because one transaction may have multiple missing fields',
        },
    };
};

export const OverviewSummaryService = {
    getOverviewSummary,
    getOverviewDashboardSummary,
};
