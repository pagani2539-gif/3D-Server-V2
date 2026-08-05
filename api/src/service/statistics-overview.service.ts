import moment from 'moment-timezone';
import { DateTimeService } from '../common/datetime-service';
import { getDetailedVehicleClass, normalizeVehicleClassCode } from '../constant/vehicle-class-map';
import { ReportDailySummaryModel, ReportDailySummaryRunModel } from '../model/report-daily-summary.model';
import { SettingDeviceModel } from '../model/setting-device.model';
import { Report3DQuery, Report3DQueryService } from './report3d-query.service';
import { OverviewSummaryService } from './overview-summary.service';

const TIMEZONE = 'Asia/Bangkok';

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

const percentage = (value: number, total: number) => total ? Math.round(value / total * 100) : 0;
const sum = (items: any[], field: string) => items.reduce((total, item) => total + Number(item[field] || 0), 0);
const minValue = (items: any[]) => {
    const values = items.filter((value) => value !== null && value !== undefined && Number.isFinite(Number(value))).map(Number);
    return values.length ? Math.min(...values) : null;
};
const maxValue = (items: any[]) => {
    const values = items.filter((value) => value !== null && value !== undefined && Number.isFinite(Number(value))).map(Number);
    return values.length ? Math.max(...values) : null;
};

const requestedDates = (doc: Report3DQuery) => {
    const range = DateTimeService.buildStringToDate(doc);
    const start = range.startDate.clone();
    const stop = range.stopDate.clone();
    const dates: string[] = [];
    for (const day = start.clone().startOf('day'); day.isSameOrBefore(stop.clone().startOf('day'), 'day'); day.add(1, 'day')) {
        dates.push(day.format('YYYY-MM-DD'));
    }
    return { dates, start, stop };
};

const dailySummaryEligibility = (doc: Report3DQuery) => {
    const unsupported = ['plate', 'province', 'status', 'lprStatus', 'transactionStatus', 'measurementStatus']
        .filter((key) => Boolean((doc as any)[key]));
    if (unsupported.length) return { eligible: false, reason: `filters-require-raw:${unsupported.join(',')}`, dates: [] as string[] };
    if (doc.comparePrevious) return { eligible: false, reason: 'comparison-requires-raw', dates: [] as string[] };
    const range = requestedDates(doc);
    if (range.start.format('HH:mm') !== '00:00' || range.stop.format('HH:mm') !== '23:59') {
        return { eligible: false, reason: 'partial-day-requires-raw', dates: range.dates };
    }
    const today = moment.tz(TIMEZONE).startOf('day');
    if (range.stop.clone().startOf('day').isSameOrAfter(today)) {
        return { eligible: false, reason: 'open-day-requires-raw', dates: range.dates };
    }
    return { eligible: true, reason: '', dates: range.dates };
};

const summaryMatch = (doc: Report3DQuery, dates: string[]) => {
    const match: any = { date: { $in: dates } };
    if (doc.stationId !== undefined && doc.stationId !== null && String(doc.stationId).trim()) match.stationId = String(doc.stationId).trim();
    if (doc.lane !== undefined && doc.lane !== null && String(doc.lane).trim()) match.lane = String(doc.lane).trim();
    if (doc.typeCar) match.legacyType = String(doc.typeCar).trim();
    if (doc.detailedClassCode) {
        match.classSource = 'detailed';
        match.classCode = String(doc.detailedClassCode).trim();
    }
    return match;
};

const normalizeMetric = (rows: any[], name: string, complete: number, divisor: number) => {
    const values = rows.map((row) => row.measurement && row.measurement[name] || {});
    return {
        average: complete ? sum(values, 'sum') / complete / divisor : null,
        min: minValue(values.map((item) => item.min)) === null ? null : Number(minValue(values.map((item) => item.min))) / divisor,
        max: maxValue(values.map((item) => item.max)) === null ? null : Number(maxValue(values.map((item) => item.max))) / divisor,
        sampleCount: complete,
    };
};

const aggregateMeasurementGroup = (rows: any[], identity: any = {}) => {
    const total = rows.reduce((value, row) => value + Number(row.measurement && row.measurement.total || 0), 0);
    const complete = rows.reduce((value, row) => value + Number(row.measurement && row.measurement.complete || 0), 0);
    return {
        ...identity,
        total,
        complete,
        coverage: total ? Number((complete / total * 100).toFixed(1)) : 0,
        issues: {
            zero: rows.reduce((value, row) => value + Number(row.measurement && row.measurement.zero || 0), 0),
            missing: rows.reduce((value, row) => value + Number(row.measurement && row.measurement.missing || 0), 0),
            invalid: rows.reduce((value, row) => value + Number(row.measurement && row.measurement.invalid || 0), 0),
        },
        metrics: {
            length: normalizeMetric(rows, 'length', complete, 1000),
            width: normalizeMetric(rows, 'width', complete, 1000),
            height: normalizeMetric(rows, 'height', complete, 1000),
            speed: normalizeMetric(rows, 'speed', complete, 1),
        },
    };
};

const groupRows = (rows: any[], keyOf: (row: any) => string) => {
    const grouped = new Map<string, any[]>();
    rows.forEach((row) => {
        const key = keyOf(row);
        grouped.set(key, [...(grouped.get(key) || []), row]);
    });
    return grouped;
};

const buildReportSummary = (rows: any[], doc: Report3DQuery, dates: string[]) => {
    const total = sum(rows, 'count');
    const transactionComplete = sum(rows, 'transactionComplete');
    const lprComplete = sum(rows, 'lprComplete');
    const speedCount = sum(rows, 'speedCount');
    const hourlyGroups = groupRows(rows, (row) => String(row.hour));
    const hourly = Array.from({ length: 24 }, (_value, hour) => {
        const bucket = hourlyGroups.get(String(hour)) || [];
        const count = sum(bucket, 'count');
        const complete = sum(bucket, 'lprComplete');
        return {
            hour,
            count,
            lprComplete: complete,
            lprIncomplete: sum(bucket, 'lprIncomplete'),
            lprNotRead: sum(bucket, 'lprNotRead'),
            transactionComplete: sum(bucket, 'transactionComplete'),
            successRate: percentage(complete, count),
        };
    });
    const dailyGroups = groupRows(rows, (row) => String(row.date));
    const daily = dates.map((date) => {
        const bucket = dailyGroups.get(date) || [];
        const count = sum(bucket, 'count');
        const complete = sum(bucket, 'lprComplete');
        return {
            date,
            count,
            lprComplete: complete,
            lprIncomplete: sum(bucket, 'lprIncomplete'),
            lprNotRead: sum(bucket, 'lprNotRead'),
            transactionComplete: sum(bucket, 'transactionComplete'),
            successRate: percentage(complete, count),
        };
    });
    const laneGroups = groupRows(rows, (row) => String(row.lane || 'unknown'));
    const lanes = Array.from(laneGroups.entries()).map(([lane, bucket]) => {
        const count = sum(bucket, 'count');
        const complete = sum(bucket, 'lprComplete');
        const laneSpeedCount = sum(bucket, 'speedCount');
        return {
            lane,
            count,
            lprComplete: complete,
            lprIncomplete: sum(bucket, 'lprIncomplete'),
            lprNotRead: sum(bucket, 'lprNotRead'),
            transactionComplete: sum(bucket, 'transactionComplete'),
            needsReview: sum(bucket, 'needsReview'),
            lprSuccessRate: percentage(complete, count),
            completeness: percentage(sum(bucket, 'transactionComplete'), count),
            averageSpeed: laneSpeedCount ? sum(bucket, 'speedTotal') / laneSpeedCount : null,
            lprNotReadRate: percentage(sum(bucket, 'lprNotRead'), count),
            latest: maxValue(bucket.map((item) => item.latest ? new Date(item.latest).getTime() : 0)) || 0,
        };
    }).sort((a, b) => b.count - a.count || a.lane.localeCompare(b.lane, 'th', { numeric: true }))
        .map((item, index) => ({ ...item, rank: index + 1 }));
    const typeGroups = groupRows(rows, (row) => String(row.legacyType || 'unknown'));
    const peak = hourly.reduce((best, item) => item.count > best.count ? item : best, hourly[0]);
    return {
        total,
        lpr: {
            complete: lprComplete,
            incomplete: sum(rows, 'lprIncomplete'),
            notRead: sum(rows, 'lprNotRead'),
            successRate: percentage(lprComplete, total),
        },
        transaction: {
            complete: transactionComplete,
            needsReview: sum(rows, 'needsReview'),
            completeness: percentage(transactionComplete, total),
        },
        averageSpeed: speedCount ? sum(rows, 'speedTotal') / speedCount : null,
        hourly,
        daily,
        peak: { hour: peak && peak.count ? peak.hour : null, count: peak ? peak.count : 0, successRate: peak ? peak.successRate : 0 },
        lanes,
        vehicleTypes: Array.from(typeGroups.entries()).map(([type, bucket]) => ({ type, count: sum(bucket, 'count') })).sort((a, b) => b.count - a.count),
        quality: {
            missingPcd: sum(rows, 'missingPcd'),
            missingLpr: sum(rows, 'missingLpr'),
            missingOverview: sum(rows, 'missingOverview'),
            missingOcr: sum(rows, 'missingOcr'),
            missingProvince: sum(rows, 'missingProvince'),
        },
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: doc.lane === undefined || doc.lane === null || doc.lane === '' ? undefined : Number(doc.lane) },
    };
};

const buildVehicleClasses = (rows: any[], doc: Report3DQuery) => {
    const total = sum(rows, 'count');
    const detailGroups = groupRows(rows, (row) => [row.classSource, row.classCode, row.className, row.classGroup].join('|'));
    const details = Array.from(detailGroups.values()).map((bucket) => {
        const first = bucket[0] || {};
        const source = String(first.classSource || 'unknown');
        const rawCode = normalizeVehicleClassCode(first.classCode);
        const known = source === 'detailed' ? getDetailedVehicleClass(rawCode) : undefined;
        const legacyCode = source === 'legacy' ? rawCode : '';
        const code = source === 'detailed' ? rawCode : '';
        const name = normalizeVehicleClassCode(first.className) || (known ? known.name : source === 'legacy' ? `Legacy class ${legacyCode}` : 'Unknown vehicle class');
        const nameTh = normalizeVehicleClassCode(first.classNameTh) || (known ? known.nameTh : name);
        const group = source === 'detailed' ? normalizeVehicleClassCode(first.classGroup) || (known ? known.group : 'unknown') : source;
        const count = sum(bucket, 'count');
        return {
            key: `${source}:${rawCode || name}`,
            code,
            name,
            nameTh,
            group,
            groupName: VEHICLE_GROUP_NAMES[group] || group,
            source,
            legacyCode,
            count,
            percent: percentage(count, total),
        };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const groups = Array.from(groupRows(details, (item) => item.group).entries()).map(([group, items]) => {
        const count = sum(items, 'count');
        return {
            group,
            name: VEHICLE_GROUP_NAMES[group] || group,
            count,
            percent: percentage(count, total),
            details: items,
        };
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return {
        total,
        groups,
        details,
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: doc.lane === undefined || doc.lane === null || doc.lane === '' ? undefined : Number(doc.lane) },
    };
};

const buildMeasurements = (rows: any[], doc: Report3DQuery) => {
    const groupBy = ['hour', 'day', 'month'].indexOf(String(doc.groupBy)) >= 0 ? String(doc.groupBy) : 'day';
    const bucketKey = (row: any) => groupBy === 'hour'
        ? `${row.date} ${String(row.hour).padStart(2, '0')}:00`
        : groupBy === 'month' ? String(row.date).slice(0, 7) : String(row.date);
    const totals = aggregateMeasurementGroup(rows);
    const trend = Array.from(groupRows(rows, bucketKey).entries()).map(([bucket, items]) => aggregateMeasurementGroup(items, { bucket })).sort((a, b) => a.bucket.localeCompare(b.bucket));
    const lanes = Array.from(groupRows(rows, (row) => String(row.lane || 'unknown')).entries()).map(([lane, items]) => aggregateMeasurementGroup(items, { lane })).sort((a, b) => b.total - a.total);
    const vehicleClasses = Array.from(groupRows(rows, (row) => [row.classGroup, row.classCode, row.className].join('|')).values()).map((items) => {
        const first = items[0] || {};
        return aggregateMeasurementGroup(items, { group: first.classGroup || 'unknown', code: first.classCode || '', name: first.className || 'Unknown vehicle class' });
    }).sort((a, b) => b.total - a.total);
    return {
        contractVersion: '1.0',
        units: { length: 'm', width: 'm', height: 'm', speed: 'km/h' },
        sourceUnits: { dimensions: 'mm', speed: 'km/h' },
        range: { startDate: doc.startDate, stopDate: doc.stopDate, lane: doc.lane === undefined || doc.lane === null || doc.lane === '' ? undefined : Number(doc.lane), groupBy },
        ...totals,
        trend,
        lanes,
        vehicleClasses,
        distributions: { length: [], width: [], height: [], speed: [] },
        correlation: {
            speedLength: { samples: 0, coefficient: null },
            speedWidth: { samples: 0, coefficient: null },
            speedHeight: { samples: 0, coefficient: null },
        },
    };
};

const previousDailyCount = async (doc: Report3DQuery, dates: string[]) => {
    if (dates.length !== 1) return null;
    const previousDate = moment.tz(dates[0], 'YYYY-MM-DD', TIMEZONE).subtract(1, 'day').format('YYYY-MM-DD');
    const run: any = await ReportDailySummaryRunModel.findOne({ date: previousDate, status: 'complete' }).lean().exec();
    if (!run) return null;
    const rows: any[] = await ReportDailySummaryModel.find(summaryMatch(doc, [previousDate])).select({ count: 1 }).lean().exec();
    return sum(rows, 'count');
};

const buildDailyOverview = (rows: any[], doc: Report3DQuery, dates: string[], payload: any, configuredLanes: any[], yesterday: number | null) => {
    const report = payload.report;
    const range = DateTimeService.buildStringToDate(doc);
    const latestDataAt = maxValue(rows.map((row) => row.latest ? new Date(row.latest).getTime() : 0)) || 0;
    const summaryRefreshedAt = maxValue(rows.map((row) => row.refreshedAt ? new Date(row.refreshedAt).getTime() : 0)) || 0;
    const stopHour = range.stopDate.hour();
    const lastDate = dates[dates.length - 1];
    const recentRows = rows.filter((row) => row.date === lastDate && Number(row.hour) === stopHour);
    const previousRows = rows.filter((row) => row.date === lastDate && Number(row.hour) === (stopHour + 23) % 24);
    const recentCount = sum(recentRows, 'count');
    const previousHourCount = sum(previousRows, 'count');
    const trendPercent = previousHourCount ? Math.round((recentCount - previousHourCount) / previousHourCount * 100) : null;
    const recentByLane = new Map<string, number>();
    recentRows.forEach((row) => recentByLane.set(String(row.lane), (recentByLane.get(String(row.lane)) || 0) + Number(row.count || 0)));
    const configuredLaneSet = new Set<string>((configuredLanes || [])
        .filter((item) => item.lane !== undefined && item.lane !== null)
        .map((item) => String(item.lane)));
    const hasLaneFilter = doc.lane !== undefined && doc.lane !== null && String(doc.lane).trim() !== '';
    const configuredLaneCount = hasLaneFilter ? (configuredLaneSet.has(String(doc.lane)) ? 1 : 0) : configuredLaneSet.size;
    const lanes = (report.lanes || []).map((lane: any) => ({
        lane: lane.lane,
        count: lane.count,
        recentCount: recentByLane.get(String(lane.lane)) || 0,
        complete: lane.transactionComplete,
        lprRead: lane.lprComplete,
        averageSpeed: lane.averageSpeed,
        completeness: lane.completeness,
        lprReadRate: lane.lprSuccessRate,
        latest: lane.latest,
    }));
    const total = Number(report.total || 0);
    const transactionComplete = Number(report.transaction && report.transaction.complete || 0);
    const lprComplete = Number(report.lpr && report.lpr.complete || 0);
    const needsReview = Number(report.transaction && report.transaction.needsReview || 0);
    const changePercent = yesterday ? Math.round((total - yesterday) / yesterday * 100) : null;
    const needsReviewByDate = new Map<string, number>();
    rows.forEach((row) => needsReviewByDate.set(String(row.date), (needsReviewByDate.get(String(row.date)) || 0) + Number(row.needsReview || 0)));
    return {
        contractVersion: 'overview.v1',
        window: { start: range.startDate.toDate(), end: range.stopDate.clone().endOf('minute').toDate(), timezone: TIMEZONE },
        freshness: { latestDataAt: latestDataAt ? new Date(latestDataAt).toISOString() : null, refreshedAt: summaryRefreshedAt ? new Date(summaryRefreshedAt).toISOString() : new Date().toISOString() },
        kpis: {
            totalRecords: total,
            recentTraffic: { recentCount, previousHourCount, trendPercent },
            activeLaneCount: lanes.filter((lane: any) => lane.count > 0).length,
            configuredLaneCount,
            transactionComplete: { count: transactionComplete, rate: percentage(transactionComplete, total), definition: 'PCD, LPR image and OCR plate are present' },
            lprReadComplete: { count: lprComplete, rate: percentage(lprComplete, total), definition: 'LPR image, OCR plate and province are present' },
            needsReview: { count: needsReview, rate: percentage(needsReview, total), definition: 'At least one required evidence or field is missing' },
        },
        traffic: {
            hourly: report.hourly,
            daily: report.daily.map((item: any) => ({ date: item.date, count: item.count, complete: item.transactionComplete, lprRead: item.lprComplete, needsReview: needsReviewByDate.get(String(item.date)) || 0 })),
            peak: report.peak,
            averageSpeed: report.averageSpeed,
            comparison: {
                yesterday,
                sevenDayAverage: null,
                todayVsYesterdayPercent: yesterday === null ? null : changePercent,
                todayVsSevenDayPercent: null,
            },
        },
        vehicleClasses: { source: 'daily-summary', items: report.vehicleTypes, note: 'Detailed vehicle class data is included in the composite vehicleClasses section' },
        lanes,
        quality: {
            totalNeedsReview: needsReview,
            totalNeedsReviewRate: percentage(needsReview, total),
            issues: report.quality,
            note: 'Issue counts can overlap because one transaction may have multiple missing fields',
        },
    };
};

const readDailySummary = async (doc: Report3DQuery) => {
    const eligibility = dailySummaryEligibility(doc);
    if (!eligibility.eligible) return { payload: null as any, reason: eligibility.reason, dates: eligibility.dates };
    const runs: any[] = await ReportDailySummaryRunModel.find({ date: { $in: eligibility.dates }, status: 'complete' }).lean().exec();
    if (runs.length !== eligibility.dates.length) return { payload: null as any, reason: 'daily-summary-coverage-incomplete', dates: eligibility.dates };
    const rows: any[] = await ReportDailySummaryModel.find(summaryMatch(doc, eligibility.dates)).lean().exec();
    const sourceCount = runs.reduce((total, run) => total + Number(run.sourceCount || 0), 0);
    if (!doc.stationId && !doc.lane && !doc.typeCar && !doc.detailedClassCode && sum(rows, 'count') !== sourceCount) {
        return { payload: null as any, reason: 'daily-summary-parity-failed', dates: eligibility.dates };
    }
    return {
        payload: {
            report: buildReportSummary(rows, doc, eligibility.dates),
            vehicleClasses: buildVehicleClasses(rows, doc),
            measurements: buildMeasurements(rows, doc),
        },
        rows,
        reason: '',
        dates: eligibility.dates,
    };
};

const getStatisticsOverview = async (input: Report3DQuery) => {
    const asOf = input.asOf && Number.isFinite(new Date(input.asOf).getTime()) ? new Date(input.asOf).toISOString() : new Date().toISOString();
    const doc: Report3DQuery = { ...input, asOf };
    const daily = await readDailySummary(doc);
    let payload = daily.payload;
    let sourceMode = 'daily-summary';
    let overview: any;
    if (!payload) {
        sourceMode = 'raw';
        const [report, vehicleClasses, measurements, overviewDashboard] = await Promise.all([
            Report3DQueryService.getSummary(doc),
            Report3DQueryService.getVehicleClassSummary(doc),
            Report3DQueryService.getMeasurementStatistics({ ...doc, groupBy: doc.groupBy || 'day', comparePrevious: false }),
            OverviewSummaryService.getOverviewDashboardSummary(doc),
        ]);
        payload = { report, vehicleClasses, measurements };
        overview = overviewDashboard;
    } else {
        const [configuredLanes, yesterday] = await Promise.all([
            SettingDeviceModel.find({}).select({ lane: 1 }).lean().exec(),
            previousDailyCount(doc, daily.dates),
        ]);
        overview = buildDailyOverview(daily.rows || [], doc, daily.dates, payload, configuredLanes, yesterday);
    }
    return {
        contractVersion: 'statistics-overview.v1',
        timezone: TIMEZONE,
        asOf,
        range: { startDate: doc.startDate, stopDate: doc.stopDate },
        filters: {
            stationId: doc.stationId || null,
            lane: doc.lane === undefined || doc.lane === null || doc.lane === '' ? null : Number(doc.lane),
            typeCar: doc.typeCar || null,
            detailedClassCode: doc.detailedClassCode || null,
            groupBy: doc.groupBy || 'day',
        },
        source: {
            mode: sourceMode,
            summarizedDates: sourceMode === 'daily-summary' ? daily.dates : [],
            fallbackReason: sourceMode === 'raw' ? daily.reason : null,
            sourceTransactionsMutated: false,
        },
        capabilities: {
            percentiles: { available: false, reason: 'Exact percentile values are not stored in daily-summary.v1' },
            thresholds: { available: false, reason: 'No owner-approved threshold table is configured' },
            wimDelivery: { available: false, reason: 'WIM delivery result telemetry is not persisted as reporting data' },
            uptime: { available: false, reason: 'Active lanes are traffic observations, not uptime telemetry' },
            summaryDistributions: { available: sourceMode === 'raw', reason: sourceMode === 'raw' ? null : 'Histograms remain available from the detailed raw measurement endpoint' },
        },
        overview,
        ...payload,
    };
};

export const StatisticsOverviewService = { getStatisticsOverview };
