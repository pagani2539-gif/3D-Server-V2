import moment from 'moment-timezone';
import { DateTimeService } from '../common/datetime-service';
import { getDetailedVehicleClass, normalizeVehicleClassCode } from '../constant/vehicle-class-map';
import { OverviewTransactionLinkModel } from '../model/overview-transaction-link.model';
import { Transaction3DModel } from '../model/transaction-3d.model';

const TIMEZONE = 'Asia/Bangkok';
const overviewCollection = OverviewTransactionLinkModel.collection.name;

export interface Report3DQuery {
    startDate: string;
    stopDate: string;
    asOf?: string;
    stationId?: string | number;
    lane?: number | string;
    search?: string;
    plate?: string;
    province?: string;
    typeCar?: string;
    detailedClassCode?: string;
    status?: string;
    lprStatus?: string;
    transactionStatus?: string;
    measurementStatus?: string;
    groupBy?: string;
    comparePrevious?: boolean;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: string;
}

const percentage = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;

const textValue = (value: any) => value !== undefined && value !== null && String(value).trim() !== '';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const VEHICLE_GROUP_NAMES: { [group: string]: string } = {
    bus: 'Bus',
    'light-vehicle': 'Light vehicle',
    motorcycle: 'Motorcycle',
    'non-motorized': 'Non-motorized',
    'non-vehicle': 'Non-vehicle',
    semitruck: 'Semitruck',
    truck: 'Truck',
    van: 'Van',
    legacy: 'Legacy class',
    unknown: 'Unknown vehicle class',
};

const numberOrUndefined = (value: any) => {
    if (value === undefined || value === null || value === '') return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

const resolveQueryRange = (doc: Report3DQuery) => {
    const objectDate = DateTimeService.buildStringToDate(doc);
    const start = objectDate.startDate.toDate();
    // The public query format has minute precision. Treat the selected stop
    // minute as inclusive so a 23:59 day filter includes the whole local day.
    const requestedStop = objectDate.stopDate.clone().endOf('minute').toDate();
    const asOf = textValue(doc.asOf) ? new Date(String(doc.asOf)) : null;
    const hasValidAsOf = asOf !== null && Number.isFinite(asOf.getTime());
    const stop = hasValidAsOf && asOf!.getTime() < requestedStop.getTime() ? asOf! : requestedStop;
    return { start, stop, requestedStop };
};

const buildMatch = (doc: Report3DQuery) => {
    const { start, stop } = resolveQueryRange(doc);
    const match: any = {
        $or: [
            { timestamp: { $gte: start, $lte: stop } },
            { timestamp: { $exists: false }, stamp: { $gte: start, $lte: stop } },
        ],
    };
    const lane = numberOrUndefined(doc.lane);
    if (lane !== undefined) match.lane = lane;
    if (textValue(doc.stationId)) {
        const stationId = String(doc.stationId).trim();
        const numericStationId = Number(stationId);
        match.stationId = Number.isFinite(numericStationId) ? { $in: [stationId, numericStationId] } : stationId;
    }
    if (textValue(doc.plate)) match.license_plate = { $regex: escapeRegex(String(doc.plate).trim()), $options: 'i' };
    if (textValue(doc.province)) match.province = { $regex: escapeRegex(String(doc.province).trim()), $options: 'i' };
    if (textValue(doc.search)) {
        const search = { $regex: escapeRegex(String(doc.search).trim()), $options: 'i' };
        match.$and = [{
            $or: [
                { license_plate: search },
                { province: search },
                { station: search },
                { stationId: search },
                { id_vehicle: search },
            ],
        }];
    }
    if (textValue(doc.typeCar)) match.typeCar = String(doc.typeCar).trim();
    if (textValue(doc.detailedClassCode)) match.detailedClassCode = String(doc.detailedClassCode).trim();
    return match;
};

const derivedStages = [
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
            pathOverviewImage: { $ifNull: ['$pathOverviewImage', { $arrayElemAt: ['$overviewLinks.pathOverviewImage', 0] }] },
            // Legacy records predate the capability snapshot and retain the
            // previous behavior: an Overview image was expected.
            overviewRequired: { $ifNull: ['$overviewExpected', true] },
            hasPcd: { $or: [{ $and: [{ $ne: ['$pathPCD', null] }, { $ne: ['$pathPCD', ''] }] }, { $and: [{ $ne: ['$pathPCDImage', null] }, { $ne: ['$pathPCDImage', ''] }] }] },
            hasLpr: { $and: [{ $ne: ['$pathImage', null] }, { $ne: ['$pathImage', ''] }] },
            hasOcr: { $and: [{ $ne: ['$license_plate', null] }, { $ne: ['$license_plate', ''] }] },
            hasProvince: { $and: [{ $ne: ['$province', null] }, { $ne: ['$province', ''] }] },
            hasOverview: { $or: [{ $and: [{ $ne: ['$pathOverviewImage', null] }, { $ne: ['$pathOverviewImage', ''] }] }, { $gt: [{ $size: '$overviewLinks' }, 0] }] },
            localTime: { $ifNull: ['$timestamp', '$stamp'] },
            laneValue: { $cond: [{ $or: [{ $eq: ['$lane', null] }, { $eq: ['$lane', ''] }] }, 'unknown', '$lane'] },
            typeValue: { $cond: [{ $or: [{ $eq: ['$typeCar', null] }, { $eq: ['$typeCar', ''] }] }, 'unknown', '$typeCar'] },
        },
    },
    {
        $addFields: {
            lprComplete: { $and: ['$hasLpr', '$hasOcr', '$hasProvince'] },
            lprPartial: { $or: ['$hasOcr', '$hasProvince'] },
            transactionComplete: { $and: ['$hasPcd', '$hasLpr', '$hasOcr'] },
            needsReview: { $or: [{ $not: ['$hasPcd'] }, { $not: ['$hasLpr'] }, { $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, { $not: ['$hasOcr'] }, { $not: ['$hasProvince'] }] },
        },
    },
];

const statusMatch = (status: string) => {
    switch (status) {
        case 'lpr_complete': return { lprComplete: true };
        case 'lpr_incomplete': return { lprComplete: false, lprPartial: true };
        case 'lpr_not_read': return { lprPartial: false };
        case 'complete': return { transactionComplete: true };
        case 'processing': return { transactionComplete: false, $or: [{ hasPcd: true }, { hasLpr: true }, { hasOcr: true }] };
        case 'needs_review': return { needsReview: true };
        case 'waiting': return { hasPcd: false, hasLpr: false, hasOcr: false };
        case 'missing_lpr': return { hasLpr: false };
        case 'missing_pcd': return { hasPcd: false };
        case 'missing_overview': return { overviewRequired: true, hasOverview: false };
        case 'missing_ocr': return { hasOcr: false };
        case 'missing_province': return { hasProvince: false };
        default: return null;
    }
};

const buildStatusStage = (doc: Report3DQuery) => {
    const conditions = [doc.status, doc.lprStatus, doc.transactionStatus]
        .filter(textValue)
        .map((value) => statusMatch(String(value)))
        .filter(Boolean);
    if (!conditions.length) return null;
    return { $match: conditions.length === 1 ? conditions[0] : { $and: conditions } };
};

const normalizeHourly = (items: any[]) => {
    const hourly = Array.from({ length: 24 }, (_value, hour) => ({ hour, count: 0, lprComplete: 0, lprIncomplete: 0, lprNotRead: 0, transactionComplete: 0, successRate: 0 }));
    items.forEach((item) => {
        const hour = Number(item._id);
        if (hour >= 0 && hour < 24) {
            hourly[hour].count = Number(item.count || 0);
            hourly[hour].lprComplete = Number(item.lprComplete || 0);
            hourly[hour].lprIncomplete = Number(item.lprIncomplete || 0);
            hourly[hour].lprNotRead = Number(item.lprNotRead || 0);
            hourly[hour].transactionComplete = Number(item.transactionComplete || 0);
            hourly[hour].successRate = percentage(hourly[hour].lprComplete, hourly[hour].count);
        }
    });
    return hourly;
};

const normalizeDaily = (items: any[], doc: Report3DQuery) => {
    const normalized = items.map((item: any) => ({
        date: String(item._id || ''),
        count: Number(item.count || 0),
        lprComplete: Number(item.lprComplete || 0),
        lprIncomplete: Number(item.lprIncomplete || 0),
        lprNotRead: Number(item.lprNotRead || 0),
        transactionComplete: Number(item.transactionComplete || 0),
        successRate: percentage(Number(item.lprComplete || 0), Number(item.count || 0)),
    }))
        .filter((item: any) => item.date)
        .sort((a: any, b: any) => a.date.localeCompare(b.date));
    const byDate = new Map<string, any>(normalized.map((item: any) => [item.date, item]));
    const { start, stop } = resolveQueryRange(doc);
    if (stop.getTime() < start.getTime()) return [];
    const startDay = moment.tz(start, TIMEZONE).startOf('day');
    const stopDay = moment.tz(stop, TIMEZONE).startOf('day');
    const daily: any[] = [];
    for (const day = startDay.clone(); day.isSameOrBefore(stopDay, 'day'); day.add(1, 'day')) {
        const date = day.format('YYYY-MM-DD');
        daily.push(byDate.get(date) || {
            date,
            count: 0,
            lprComplete: 0,
            lprIncomplete: 0,
            lprNotRead: 0,
            transactionComplete: 0,
            successRate: 0,
        });
    }
    return daily;
};

const MEASUREMENT_UNITS = {
    length: 'm',
    width: 'm',
    height: 'm',
    speed: 'km/h',
};

const MEASUREMENT_BOUNDARIES: { [key: string]: number[] } = {
    length: [0, 5, 10, 15, 20, 25, 30],
    width: [0, 1, 1.5, 2, 2.5, 3, 4, 6],
    height: [0, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 6],
    speed: [0, 20, 40, 60, 80, 100, 120, 160, 250],
};

const measurementStages = [
    {
        $addFields: {
            measurementLengthMm: { $convert: { input: '$long', to: 'double', onError: null, onNull: null } },
            measurementWidthMm: { $convert: { input: '$width', to: 'double', onError: null, onNull: null } },
            measurementHeightMm: { $convert: { input: '$hight', to: 'double', onError: null, onNull: null } },
            measurementSpeedKmh: { $convert: { input: '$speed', to: 'double', onError: null, onNull: null } },
            measurementLocalTime: { $ifNull: ['$timestamp', '$stamp'] },
            measurementClassGroup: {
                $cond: [
                    { $and: [{ $ne: ['$detailedClassGroup', null] }, { $ne: ['$detailedClassGroup', ''] }] },
                    '$detailedClassGroup',
                    { $cond: [{ $and: [{ $ne: ['$typeCar', null] }, { $ne: ['$typeCar', ''] }] }, 'legacy', 'unknown'] },
                ],
            },
            measurementClassCode: {
                $cond: [
                    { $and: [{ $ne: ['$detailedClassCode', null] }, { $ne: ['$detailedClassCode', ''] }] },
                    '$detailedClassCode',
                    { $ifNull: ['$typeCar', ''] },
                ],
            },
            measurementClassName: {
                $cond: [
                    { $and: [{ $ne: ['$detailedClassName', null] }, { $ne: ['$detailedClassName', ''] }] },
                    '$detailedClassName',
                    { $concat: ['Legacy class ', { $ifNull: ['$typeCar', 'unknown'] }] },
                ],
            },
        },
    },
    {
        $addFields: {
            measurementHasLength: { $gt: ['$measurementLengthMm', 0] },
            measurementHasWidth: { $gt: ['$measurementWidthMm', 0] },
            measurementHasHeight: { $gt: ['$measurementHeightMm', 0] },
            measurementHasSpeed: { $gt: ['$measurementSpeedKmh', 0] },
            measurementHasNegative: {
                $or: [
                    { $lt: ['$measurementLengthMm', 0] },
                    { $lt: ['$measurementWidthMm', 0] },
                    { $lt: ['$measurementHeightMm', 0] },
                    { $lt: ['$measurementSpeedKmh', 0] },
                ],
            },
        },
    },
    {
        $addFields: {
            measurementComplete: {
                $and: ['$measurementHasLength', '$measurementHasWidth', '$measurementHasHeight', '$measurementHasSpeed'],
            },
            measurementIssue: {
                $switch: {
                    branches: [
                        { case: { $and: ['$measurementHasLength', '$measurementHasWidth', '$measurementHasHeight', '$measurementHasSpeed'] }, then: 'complete' },
                        { case: '$measurementHasNegative', then: 'invalid' },
                        { case: { $or: [{ $eq: ['$measurementLengthMm', 0] }, { $eq: ['$measurementWidthMm', 0] }, { $eq: ['$measurementHeightMm', 0] }, { $eq: ['$measurementSpeedKmh', 0] }] }, then: 'zero' },
                    ],
                    default: 'missing',
                },
            },
        },
    },
];

const measurementStatusStage = (doc: Report3DQuery) => {
    const status = String(doc.measurementStatus || '').trim();
    if (!status) return null;
    if (status === 'incomplete') return { $match: { measurementIssue: { $ne: 'complete' } } };
    if (['complete', 'zero', 'missing', 'invalid'].indexOf(status) < 0) return null;
    return { $match: { measurementIssue: status } };
};

const metricAccumulator = (name: string, field: string) => ({
    [`${name}Sum`]: { $sum: { $cond: ['$measurementComplete', `$measurement${field}`, 0] } },
    [`${name}Min`]: { $min: { $cond: ['$measurementComplete', `$measurement${field}`, null] } },
    [`${name}Max`]: { $max: { $cond: ['$measurementComplete', `$measurement${field}`, null] } },
});

const correlationAccumulator = () => ({
    count: { $sum: 1 },
    speedSum: { $sum: '$measurementSpeedKmh' },
    speedSquaredSum: { $sum: { $multiply: ['$measurementSpeedKmh', '$measurementSpeedKmh'] } },
    lengthSum: { $sum: '$measurementLengthMm' },
    lengthSquaredSum: { $sum: { $multiply: ['$measurementLengthMm', '$measurementLengthMm'] } },
    widthSum: { $sum: '$measurementWidthMm' },
    widthSquaredSum: { $sum: { $multiply: ['$measurementWidthMm', '$measurementWidthMm'] } },
    heightSum: { $sum: '$measurementHeightMm' },
    heightSquaredSum: { $sum: { $multiply: ['$measurementHeightMm', '$measurementHeightMm'] } },
    speedLengthSum: { $sum: { $multiply: ['$measurementSpeedKmh', '$measurementLengthMm'] } },
    speedWidthSum: { $sum: { $multiply: ['$measurementSpeedKmh', '$measurementWidthMm'] } },
    speedHeightSum: { $sum: { $multiply: ['$measurementSpeedKmh', '$measurementHeightMm'] } },
});

const measurementGroupAccumulator = () => ({
    total: { $sum: 1 },
    complete: { $sum: { $cond: ['$measurementComplete', 1, 0] } },
    zero: { $sum: { $cond: [{ $eq: ['$measurementIssue', 'zero'] }, 1, 0] } },
    missing: { $sum: { $cond: [{ $eq: ['$measurementIssue', 'missing'] }, 1, 0] } },
    invalid: { $sum: { $cond: [{ $eq: ['$measurementIssue', 'invalid'] }, 1, 0] } },
    ...metricAccumulator('length', 'LengthMm'),
    ...metricAccumulator('width', 'WidthMm'),
    ...metricAccumulator('height', 'HeightMm'),
    ...metricAccumulator('speed', 'SpeedKmh'),
});

const flattenMetricAccumulator = (group: any, name: string, divisor: number) => {
    const complete = Number(group && group.complete || 0);
    const convert = (value: any) => value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value) / divisor;
    const sum = Number(group && group[`${name}Sum`] || 0);
    return {
        average: complete ? sum / complete / divisor : null,
        min: convert(group && group[`${name}Min`]),
        max: convert(group && group[`${name}Max`]),
        sampleCount: complete,
    };
};

const normalizeCorrelation = (group: any, metric: string) => {
    const count = Number(group && group.count || 0);
    const xSum = Number(group && group.speedSum || 0);
    const xSquaredSum = Number(group && group.speedSquaredSum || 0);
    const ySum = Number(group && group[`${metric}Sum`] || 0);
    const ySquaredSum = Number(group && group[`${metric}SquaredSum`] || 0);
    const xySum = Number(group && group[`speed${metric[0].toUpperCase()}${metric.slice(1)}Sum`] || 0);
    const numerator = count * xySum - xSum * ySum;
    const denominator = Math.sqrt((count * xSquaredSum - xSum * xSum) * (count * ySquaredSum - ySum * ySum));
    return { samples: count, coefficient: denominator > 0 ? Number(Math.max(-1, Math.min(1, numerator / denominator)).toFixed(4)) : null };
};

const previousRange = (doc: Report3DQuery) => {
    const effective = resolveQueryRange(doc);
    const start = moment.tz(effective.start, TIMEZONE);
    const stop = moment.tz(effective.stop, TIMEZONE);
    const duration = Math.max(0, stop.valueOf() - start.valueOf());
    const previousStop = start.clone().subtract(1, 'minute');
    const previousStart = previousStop.clone().subtract(duration, 'milliseconds');
    return {
        startDate: previousStart.format('DD-MM-YYYY HH:mm'),
        stopDate: previousStop.format('DD-MM-YYYY HH:mm'),
    };
};

const normalizeMeasurementGroup = (group: any, identity: any = {}) => {
    const total = Number(group && group.total || 0);
    const complete = Number(group && group.complete || 0);
    return {
        ...identity,
        total,
        complete,
        coverage: total ? Number((complete / total * 100).toFixed(1)) : 0,
        issues: {
            zero: Number(group && group.zero || 0),
            missing: Number(group && group.missing || 0),
            invalid: Number(group && group.invalid || 0),
        },
        metrics: {
            length: flattenMetricAccumulator(group, 'length', 1000),
            width: flattenMetricAccumulator(group, 'width', 1000),
            height: flattenMetricAccumulator(group, 'height', 1000),
            speed: flattenMetricAccumulator(group, 'speed', 1),
        },
    };
};

const normalizeMeasurementTrend = (items: any[], doc: Report3DQuery, groupBy: string) => {
    const normalized = (items || []).map((item: any) => normalizeMeasurementGroup(item, { bucket: String(item._id || '') }));
    const byBucket = new Map<string, any>(normalized.map((item: any) => [item.bucket, item]));
    const { start, stop } = resolveQueryRange(doc);
    if (stop.getTime() < start.getTime()) return [];
    const cursor = moment.tz(start, TIMEZONE).startOf(groupBy as any);
    const end = moment.tz(stop, TIMEZONE).startOf(groupBy as any);
    const format = groupBy === 'hour' ? 'YYYY-MM-DD HH:00' : groupBy === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';
    const trend: any[] = [];
    for (const bucket = cursor.clone(); bucket.isSameOrBefore(end); bucket.add(1, groupBy as any)) {
        const key = bucket.format(format);
        trend.push(byBucket.get(key) || normalizeMeasurementGroup({}, { bucket: key }));
    }
    return trend;
};

const histogramPipeline = (field: string, boundaries: number[]) => [
    { $match: { measurementComplete: true, [field]: { $gt: 0 } } },
    {
        $bucket: {
            groupBy: `$${field}`,
            boundaries,
            default: 'overflow',
            output: { count: { $sum: 1 } },
        },
    },
];

const getMeasurementStatistics = async (doc: Report3DQuery) => {
    const groupBy = ['hour', 'day', 'month'].indexOf(String(doc.groupBy)) >= 0 ? String(doc.groupBy) : 'day';
    const trendFormat = groupBy === 'hour' ? '%Y-%m-%d %H:00' : groupBy === 'month' ? '%Y-%m' : '%Y-%m-%d';
    const pipeline: any[] = [
        { $match: buildMatch(doc) },
        ...measurementStages,
        ...(measurementStatusStage(doc) ? [measurementStatusStage(doc)] : []),
        {
            $facet: {
                totals: [{ $group: { _id: null, ...measurementGroupAccumulator() } }],
                trend: [
                    {
                        $group: {
                            _id: { $dateToString: { format: trendFormat, date: '$measurementLocalTime', timezone: TIMEZONE } },
                            ...measurementGroupAccumulator(),
                        },
                    },
                    { $sort: { _id: 1 } },
                ],
                lanes: [
                    { $group: { _id: '$lane', ...measurementGroupAccumulator() } },
                    { $sort: { total: -1, _id: 1 } },
                ],
                vehicleClasses: [
                    { $group: { _id: { group: '$measurementClassGroup', code: '$measurementClassCode', name: '$measurementClassName' }, ...measurementGroupAccumulator() } },
                    { $sort: { total: -1, '_id.group': 1, '_id.name': 1 } },
                ],
                length: histogramPipeline('measurementLengthMm', MEASUREMENT_BOUNDARIES.length),
                width: histogramPipeline('measurementWidthMm', MEASUREMENT_BOUNDARIES.width),
                height: histogramPipeline('measurementHeightMm', MEASUREMENT_BOUNDARIES.height),
                speed: histogramPipeline('measurementSpeedKmh', MEASUREMENT_BOUNDARIES.speed),
                correlation: [
                    { $match: { measurementComplete: true } },
                    { $group: { _id: null, ...correlationAccumulator() } },
                ],
            },
        },
    ];
    const result: any[] = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true).exec();
    const facet: any = result[0] || {};
    const totals = facet.totals && facet.totals[0] ? facet.totals[0] : {};
    const normalizeLane = (item: any) => normalizeMeasurementGroup(item, { lane: item._id === null || item._id === undefined || item._id === '' ? 'unknown' : String(item._id) });
    const normalizeClass = (item: any) => normalizeMeasurementGroup(item, {
        group: String(item._id && item._id.group || 'unknown'),
        code: String(item._id && item._id.code || ''),
        name: String(item._id && item._id.name || 'Unknown vehicle class'),
    });
    const normalizeHistogram = (items: any[], boundaries: number[], divisor: number) => (items || []).map((item: any) => {
        const rawFrom = item._id === 'overflow' ? null : Number(item._id);
        const index = rawFrom === null ? -1 : boundaries.indexOf(rawFrom);
        const rawTo = index >= 0 && index < boundaries.length - 1 ? boundaries[index + 1] : null;
        return {
            from: rawFrom === null ? null : rawFrom / divisor,
            to: rawTo === null ? null : rawTo / divisor,
            count: Number(item.count || 0),
        };
    });
    const total = Number(totals.total || 0);
    const complete = Number(totals.complete || 0);
    const response: any = {
        contractVersion: '1.0',
        units: MEASUREMENT_UNITS,
        sourceUnits: { dimensions: 'mm', speed: 'km/h' },
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: numberOrUndefined(doc.lane), groupBy },
        total,
        complete,
        coverage: total ? Number((complete / total * 100).toFixed(1)) : 0,
        issues: {
            zero: Number(totals.zero || 0),
            missing: Number(totals.missing || 0),
            invalid: Number(totals.invalid || 0),
        },
        metrics: {
            length: flattenMetricAccumulator(totals, 'length', 1000),
            width: flattenMetricAccumulator(totals, 'width', 1000),
            height: flattenMetricAccumulator(totals, 'height', 1000),
            speed: flattenMetricAccumulator(totals, 'speed', 1),
        },
        trend: normalizeMeasurementTrend(facet.trend || [], doc, groupBy),
        lanes: (facet.lanes || []).map(normalizeLane),
        vehicleClasses: (facet.vehicleClasses || []).map(normalizeClass),
        distributions: {
            length: normalizeHistogram(facet.length, MEASUREMENT_BOUNDARIES.length, 1000),
            width: normalizeHistogram(facet.width, MEASUREMENT_BOUNDARIES.width, 1000),
            height: normalizeHistogram(facet.height, MEASUREMENT_BOUNDARIES.height, 1000),
            speed: normalizeHistogram(facet.speed, MEASUREMENT_BOUNDARIES.speed, 1),
        },
        correlation: facet.correlation && facet.correlation[0] ? {
            speedLength: normalizeCorrelation(facet.correlation[0], 'length'),
            speedWidth: normalizeCorrelation(facet.correlation[0], 'width'),
            speedHeight: normalizeCorrelation(facet.correlation[0], 'height'),
        } : {
            speedLength: { samples: 0, coefficient: null },
            speedWidth: { samples: 0, coefficient: null },
            speedHeight: { samples: 0, coefficient: null },
        },
    };
    if (doc.comparePrevious) {
        const prior = previousRange(doc);
        const previous = await getMeasurementStatistics({ ...doc, ...prior, comparePrevious: false });
        const percentChange = (current: any, old: any) => old ? Number(((Number(current || 0) - Number(old || 0)) / Number(old) * 100).toFixed(1)) : null;
        response.comparison = {
            previousRange: prior,
            total: { current: response.total, previous: previous.total, delta: response.total - previous.total, percent: percentChange(response.total, previous.total) },
            coverage: { current: response.coverage, previous: previous.coverage, delta: Number((response.coverage - previous.coverage).toFixed(1)) },
            metrics: Object.keys(MEASUREMENT_UNITS).reduce((result: any, key) => {
                result[key] = {
                    current: response.metrics[key].average,
                    previous: previous.metrics[key].average,
                    delta: response.metrics[key].average === null || previous.metrics[key].average === null ? null : Number((response.metrics[key].average - previous.metrics[key].average).toFixed(key === 'speed' ? 1 : 2)),
                    percent: percentChange(response.metrics[key].average, previous.metrics[key].average),
                    unit: MEASUREMENT_UNITS[key as keyof typeof MEASUREMENT_UNITS],
                };
                return result;
            }, {}),
        };
        const issueRate = (payload: any) => payload.total ? Number(((Number(payload.issues.zero || 0) + Number(payload.issues.missing || 0) + Number(payload.issues.invalid || 0)) / payload.total * 100).toFixed(1)) : 0;
        const currentIssueRate = issueRate(response);
        const previousIssueRate = issueRate(previous);
        response.qualityChange = {
            currentIssueRate,
            previousIssueRate,
            issueRateDelta: Number((currentIssueRate - previousIssueRate).toFixed(1)),
            coverageDelta: response.comparison.coverage.delta,
            direction: response.comparison.coverage.delta > 0 ? 'improved' : response.comparison.coverage.delta < 0 ? 'declined' : 'stable',
        };
    }
    return response;
};

const getSummary = async (doc: Report3DQuery) => {
    const pipeline: any[] = [
        { $match: buildMatch(doc) },
        ...derivedStages,
        ...(buildStatusStage(doc) ? [buildStatusStage(doc)] : []),
        {
            $facet: {
                totals: [{
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        lprComplete: { $sum: { $cond: ['$lprComplete', 1, 0] } },
                        lprIncomplete: { $sum: { $cond: [{ $and: [{ $not: ['$lprComplete'] }, '$lprPartial'] }, 1, 0] } },
                        lprNotRead: { $sum: { $cond: [{ $not: ['$lprPartial'] }, 1, 0] } },
                        transactionComplete: { $sum: { $cond: ['$transactionComplete', 1, 0] } },
                        missingPcd: { $sum: { $cond: ['$hasPcd', 0, 1] } },
                        missingLpr: { $sum: { $cond: ['$hasLpr', 0, 1] } },
                        missingOverview: { $sum: { $cond: [{ $and: ['$overviewRequired', { $not: ['$hasOverview'] }] }, 1, 0] } },
                        missingOcr: { $sum: { $cond: ['$hasOcr', 0, 1] } },
                        missingProvince: { $sum: { $cond: ['$hasProvince', 0, 1] } },
                        needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } },
                        speedTotal: { $sum: { $cond: [{ $and: [{ $ne: ['$speed', null] }, { $gte: ['$speed', 0] }] }, '$speed', 0] } },
                        speedCount: { $sum: { $cond: [{ $and: [{ $ne: ['$speed', null] }, { $gte: ['$speed', 0] }] }, 1, 0] } },
                    },
                }],
                hourly: [
                    { $group: { _id: { $hour: { date: '$localTime', timezone: TIMEZONE } }, count: { $sum: 1 }, lprComplete: { $sum: { $cond: ['$lprComplete', 1, 0] } }, lprIncomplete: { $sum: { $cond: [{ $and: [{ $not: ['$lprComplete'] }, '$lprPartial'] }, 1, 0] } }, lprNotRead: { $sum: { $cond: [{ $not: ['$lprPartial'] }, 1, 0] } }, transactionComplete: { $sum: { $cond: ['$transactionComplete', 1, 0] } } } },
                    { $sort: { _id: 1 } },
                ],
                daily: [
                    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$localTime', timezone: TIMEZONE } }, count: { $sum: 1 }, lprComplete: { $sum: { $cond: ['$lprComplete', 1, 0] } }, lprIncomplete: { $sum: { $cond: [{ $and: [{ $not: ['$lprComplete'] }, '$lprPartial'] }, 1, 0] } }, lprNotRead: { $sum: { $cond: [{ $not: ['$lprPartial'] }, 1, 0] } }, transactionComplete: { $sum: { $cond: ['$transactionComplete', 1, 0] } } } },
                    { $sort: { _id: 1 } },
                ],
                lanes: [
                    { $group: { _id: '$laneValue', count: { $sum: 1 }, lprComplete: { $sum: { $cond: ['$lprComplete', 1, 0] } }, lprIncomplete: { $sum: { $cond: [{ $and: [{ $not: ['$lprComplete'] }, '$lprPartial'] }, 1, 0] } }, lprNotRead: { $sum: { $cond: [{ $not: ['$lprPartial'] }, 1, 0] } }, transactionComplete: { $sum: { $cond: ['$transactionComplete', 1, 0] } }, needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } }, speedTotal: { $sum: { $cond: [{ $and: [{ $ne: ['$speed', null] }, { $gte: ['$speed', 0] }] }, '$speed', 0] } }, speedCount: { $sum: { $cond: [{ $and: [{ $ne: ['$speed', null] }, { $gte: ['$speed', 0] }] }, 1, 0] } }, latest: { $max: '$localTime' } } },
                    { $sort: { count: -1, _id: 1 } },
                ],
                vehicleTypes: [
                    { $group: { _id: '$typeValue', count: { $sum: 1 } } },
                    { $sort: { count: -1, _id: 1 } },
                ],
            },
        },
    ];
    const result: any[] = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true).exec();
    const facet: any = result[0] || {};
    const totals: any = facet.totals && facet.totals[0] ? facet.totals[0] : {};
    const total = Number(totals.total || 0);
    const lprComplete = Number(totals.lprComplete || 0);
    const transactionComplete = Number(totals.transactionComplete || 0);
    const speedCount = Number(totals.speedCount || 0);

    const lanes = (facet.lanes || []).map((item: any) => ({
        lane: String(item._id || 'unknown'),
        count: Number(item.count || 0),
        lprComplete: Number(item.lprComplete || 0),
        lprIncomplete: Number(item.lprIncomplete || 0),
        lprNotRead: Number(item.lprNotRead || 0),
        transactionComplete: Number(item.transactionComplete || 0),
        needsReview: Number(item.needsReview || 0),
        lprSuccessRate: percentage(Number(item.lprComplete || 0), Number(item.count || 0)),
        completeness: percentage(Number(item.transactionComplete || 0), Number(item.count || 0)),
        averageSpeed: Number(item.speedCount || 0) ? Number(item.speedTotal || 0) / Number(item.speedCount) : null,
        lprNotReadRate: percentage(Number(item.lprNotRead || 0), Number(item.count || 0)),
        latest: item.latest ? new Date(item.latest).getTime() : 0,
    })).map((item: any, index: number) => ({ ...item, rank: index + 1 }));

    const hourly = normalizeHourly(facet.hourly || []);
    const peakHour = hourly.reduce((peak: any, item: any) => item.count > peak.count ? item : peak, { hour: null, count: 0, successRate: 0 });

    return {
        total,
        lpr: {
            complete: lprComplete,
            incomplete: Number(totals.lprIncomplete || 0),
            notRead: Number(totals.lprNotRead || 0),
            successRate: percentage(lprComplete, total),
        },
        transaction: {
            complete: transactionComplete,
            needsReview: Number(totals.needsReview || 0),
            completeness: percentage(transactionComplete, total),
        },
        averageSpeed: speedCount ? Number(totals.speedTotal || 0) / speedCount : null,
        hourly,
        daily: normalizeDaily(facet.daily || [], doc),
        peak: {
            hour: peakHour.count ? peakHour.hour : null,
            count: Number(peakHour.count || 0),
            successRate: Number(peakHour.successRate || 0),
        },
        lanes,
        vehicleTypes: (facet.vehicleTypes || []).map((item: any) => ({ type: String(item._id || 'unknown'), count: Number(item.count || 0) })),
        quality: {
            missingPcd: Number(totals.missingPcd || 0),
            missingLpr: Number(totals.missingLpr || 0),
            missingOverview: Number(totals.missingOverview || 0),
            missingOcr: Number(totals.missingOcr || 0),
            missingProvince: Number(totals.missingProvince || 0),
        },
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: numberOrUndefined(doc.lane) },
    };
};

const getVehicleClassSummary = async (doc: Report3DQuery) => {
    const pipeline: any[] = [
        { $match: buildMatch(doc) },
        {
            $addFields: {
                hasDetailedClass: {
                    $or: [
                        { $and: [{ $ne: ['$detailedClassCode', null] }, { $ne: ['$detailedClassCode', ''] }] },
                        { $and: [{ $ne: ['$detailedClassName', null] }, { $ne: ['$detailedClassName', ''] }] },
                        { $and: [{ $ne: ['$pcdClassCmk', null] }, { $ne: ['$pcdClassCmk', ''] }] },
                        { $and: [{ $ne: ['$pcdClassName', null] }, { $ne: ['$pcdClassName', ''] }] },
                    ],
                },
                hasLegacyClass: { $and: [{ $ne: ['$typeCar', null] }, { $ne: ['$typeCar', ''] }] },
                reportClassCode: {
                    $cond: [
                        { $and: [{ $ne: ['$detailedClassCode', null] }, { $ne: ['$detailedClassCode', ''] }] },
                        '$detailedClassCode',
                        '$pcdClassCmk',
                    ],
                },
                reportClassName: {
                    $cond: [
                        { $and: [{ $ne: ['$detailedClassName', null] }, { $ne: ['$detailedClassName', ''] }] },
                        '$detailedClassName',
                        '$pcdClassName',
                    ],
                },
            },
        },
        {
            $addFields: {
                reportClassSource: { $cond: ['$hasDetailedClass', 'detailed', { $cond: ['$hasLegacyClass', 'legacy', 'unknown'] }] },
                reportClassKey: {
                    $cond: [
                        '$hasDetailedClass',
                        { $cond: [{ $and: [{ $ne: ['$reportClassCode', null] }, { $ne: ['$reportClassCode', ''] }] }, '$reportClassCode', '$reportClassName'] },
                        { $cond: ['$hasLegacyClass', '$typeCar', ''] },
                    ],
                },
            },
        },
        {
            $facet: {
                totals: [{ $group: { _id: null, total: { $sum: 1 } } }],
                details: [
                    {
                        $group: {
                            _id: { source: '$reportClassSource', code: '$reportClassKey' },
                            count: { $sum: 1 },
                            name: { $max: '$reportClassName' },
                            nameTh: { $max: '$detailedClassNameTh' },
                            group: { $max: '$detailedClassGroup' },
                        },
                    },
                    { $sort: { count: -1, '_id.source': 1, '_id.code': 1 } },
                ],
            },
        },
    ];

    const result: any[] = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true).exec();
    const facet: any = result[0] || {};
    const total = facet.totals && facet.totals[0] ? Number(facet.totals[0].total || 0) : 0;
    const details = (facet.details || []).map((item: any) => {
        const source = String(item._id && item._id.source || 'unknown');
        const rawCode = normalizeVehicleClassCode(item._id && item._id.code);
        const known = source === 'detailed' ? getDetailedVehicleClass(rawCode) : undefined;
        const legacyCode = source === 'legacy' ? rawCode : '';
        const code = source === 'detailed' ? rawCode : '';
        const name = normalizeVehicleClassCode(item.name) || (known ? known.name : source === 'legacy' ? `Legacy class ${legacyCode}` : 'Unknown vehicle class');
        const nameTh = normalizeVehicleClassCode(item.nameTh) || (known ? known.nameTh : name);
        const group = source === 'detailed'
            ? normalizeVehicleClassCode(item.group) || (known ? known.group : 'unknown')
            : source;
        return {
            key: `${source}:${rawCode || name}`,
            code,
            name,
            nameTh,
            group,
            groupName: VEHICLE_GROUP_NAMES[group] || group,
            source,
            legacyCode,
            count: Number(item.count || 0),
            percent: percentage(Number(item.count || 0), total),
        };
    });

    const groupMap = new Map<string, any>();
    details.forEach((item: any) => {
        const current = groupMap.get(item.group) || {
            group: item.group,
            name: item.groupName,
            count: 0,
            percent: 0,
            details: [],
        };
        current.count += item.count;
        current.details.push(item);
        groupMap.set(item.group, current);
    });
    const groups = Array.from(groupMap.values())
        .map((item: any) => ({ ...item, percent: percentage(item.count, total), details: item.details.sort((a: any, b: any) => b.count - a.count || a.name.localeCompare(b.name)) }))
        .sort((a: any, b: any) => b.count - a.count || a.name.localeCompare(b.name));

    return {
        total,
        groups,
        details,
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: numberOrUndefined(doc.lane) },
    };
};

const getTransactions = async (doc: Report3DQuery) => {
    const page = Math.max(1, Math.floor(Number(doc.page) || 1));
    const pageSize = Math.min(200, Math.max(1, Math.floor(Number(doc.pageSize) || 50)));
    const sortField = ['timestamp', 'stamp', 'lane', 'typeCar', 'speed', 'license_plate'].indexOf(String(doc.sortBy)) >= 0 ? String(doc.sortBy) : 'timestamp';
    const sortDirection = String(doc.sortOrder).toLowerCase() === 'asc' ? 1 : -1;
    const statusStage = buildStatusStage(doc);
    const pipeline: any[] = [
        { $match: buildMatch(doc) },
        ...derivedStages,
    ];
    if (statusStage) pipeline.push(statusStage);
    pipeline.push({
        $facet: {
            items: [{ $sort: { [sortField]: sortDirection } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }, { $project: { overviewExpected: 0, overviewRequired: 0 } }],
            total: [{ $group: { _id: null, value: { $sum: 1 } } }],
        },
    });
    const result: any[] = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true).exec();
    const facet: any = result[0] || {};
    const total = facet.total && facet.total[0] ? Number(facet.total[0].value || 0) : 0;
    return {
        items: facet.items || [],
        page,
        pageSize,
        total,
        totalPages: total ? Math.ceil(total / pageSize) : 0,
    };
};

const getMeasurementTransactions = async (doc: Report3DQuery) => {
    const page = Math.max(1, Math.floor(Number(doc.page) || 1));
    const pageSize = Math.min(200, Math.max(1, Math.floor(Number(doc.pageSize) || 50)));
    const sortField = ['timestamp', 'stamp', 'lane', 'typeCar', 'speed', 'license_plate'].indexOf(String(doc.sortBy)) >= 0 ? String(doc.sortBy) : 'timestamp';
    const sortDirection = String(doc.sortOrder).toLowerCase() === 'asc' ? 1 : -1;
    const statusStage = measurementStatusStage(doc);
    const pipeline: any[] = [
        { $match: buildMatch(doc) },
        ...measurementStages,
    ];
    if (statusStage) pipeline.push(statusStage);
    pipeline.push({
        $facet: {
            items: [{ $sort: { [sortField]: sortDirection } }, { $skip: (page - 1) * pageSize }, { $limit: pageSize }],
            total: [{ $group: { _id: null, value: { $sum: 1 } } }],
        },
    });
    const result: any[] = await Transaction3DModel.aggregate(pipeline).allowDiskUse(true).exec();
    const facet: any = result[0] || {};
    const total = facet.total && facet.total[0] ? Number(facet.total[0].value || 0) : 0;
    return {
        items: facet.items || [],
        page,
        pageSize,
        total,
        totalPages: total ? Math.ceil(total / pageSize) : 0,
    };
};

export const Report3DQueryService = {
    getSummary,
    getVehicleClassSummary,
    getTransactions,
    getMeasurementStatistics,
    getMeasurementTransactions,
};
