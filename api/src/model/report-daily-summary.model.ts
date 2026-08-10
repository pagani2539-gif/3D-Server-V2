import mongoose from 'mongoose';

/*
 * Reporting-only derived data. These collections are deliberately separate
 * from transaction_3ds so rebuilding statistics can never rewrite source
 * transactions or affect Sensor TCP/XML, PCD HTTP, or Socket.IO processing.
 */
const ReportDailySummarySchema = new mongoose.Schema({
    date: { type: String, required: true },
    identityKey: { type: String, required: true },
    hour: { type: Number, required: true },
    stationId: { type: String, required: true },
    lane: { type: String, required: true },
    classSource: { type: String, required: true },
    classCode: { type: String, required: true },
    className: { type: String, required: true },
    classNameTh: { type: String, default: '' },
    classGroup: { type: String, required: true },
    legacyType: { type: String, default: '' },
    count: { type: Number, required: true },
    lprComplete: { type: Number, required: true },
    lprIncomplete: { type: Number, required: true },
    lprNotRead: { type: Number, required: true },
    transactionComplete: { type: Number, required: true },
    needsReview: { type: Number, required: true },
    missingPcd: { type: Number, required: true },
    missingLpr: { type: Number, required: true },
    missingOverview: { type: Number, required: true },
    missingOcr: { type: Number, required: true },
    missingProvince: { type: Number, required: true },
    speedTotal: { type: Number, required: true },
    speedCount: { type: Number, required: true },
    latest: { type: Date },
    measurement: { type: mongoose.Schema.Types.Mixed, required: true },
    generationId: { type: String, required: true },
    refreshedAt: { type: Date, required: true },
}, { collection: 'report_daily_summaries' });

ReportDailySummarySchema.index({ date: 1, identityKey: 1 }, { unique: true });
ReportDailySummarySchema.index({ date: 1, stationId: 1, lane: 1, hour: 1 });
ReportDailySummarySchema.index({ date: 1, classSource: 1, classCode: 1 });

const ReportDailySummaryRunSchema = new mongoose.Schema({
    date: { type: String, required: true, unique: true },
    status: { type: String, required: true, enum: ['running', 'complete', 'failed'] },
    generationId: { type: String, required: true },
    sourceCount: { type: Number, default: 0 },
    summaryCount: { type: Number, default: 0 },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date },
    error: { type: String, default: '' },
    contractVersion: { type: String, required: true, default: 'daily-summary.v1' },
}, { collection: 'report_daily_summary_runs' });

export const ReportDailySummaryModel = mongoose.model('report_daily_summaries', ReportDailySummarySchema);
export const ReportDailySummaryRunModel = mongoose.model('report_daily_summary_runs', ReportDailySummaryRunSchema);
