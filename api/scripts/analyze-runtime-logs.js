const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const valueAfter = (flag) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
};

const pm2Home = process.env.PM2_HOME || path.join(os.homedir(), '.pm2');
const outPath = path.resolve(valueAfter('--out') || path.join(pm2Home, 'logs', '3d-api-out-0.log'));
const errorPath = path.resolve(valueAfter('--error') || path.join(pm2Home, 'logs', '3d-api-error-0.log'));
const outputPath = valueAfter('--output');
const sinceValue = valueAfter('--since');
const sinceMs = sinceValue ? new Date(sinceValue).getTime() : NaN;
if (sinceValue && !Number.isFinite(sinceMs)) throw new Error(`Invalid --since value: ${sinceValue}`);

const readLines = (filePath) => fs.existsSync(filePath)
    ? fs.readFileSync(filePath, 'utf8').split(/\r?\n/)
    : [];

const percentile = (values, ratio) => {
    const sorted = values.filter(Number.isFinite).sort((left, right) => left - right);
    if (!sorted.length) return null;
    return sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)];
};

const summarize = (values) => ({
    count: values.filter(Number.isFinite).length,
    median: percentile(values, 0.5),
    p95: percentile(values, 0.95),
    max: values.filter(Number.isFinite).length ? Math.max(...values.filter(Number.isFinite)) : null,
});

const parseJsonMarker = (line, marker) => {
    const markerIndex = line.indexOf(marker);
    if (markerIndex < 0) return undefined;
    const jsonStart = line.indexOf('{', markerIndex + marker.length);
    if (jsonStart < 0) return undefined;
    try { return JSON.parse(line.slice(jsonStart)); } catch (_error) { return undefined; }
};

const lineTimestamp = (line) => {
    const match = line.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/);
    return match ? new Date(match[0]).getTime() : NaN;
};
const filterSince = (lines) => {
    if (!Number.isFinite(sinceMs)) return lines;
    let latestTimestamp = NaN;
    return lines.filter((line) => {
        const timestamp = lineTimestamp(line);
        if (Number.isFinite(timestamp)) latestTimestamp = timestamp;
        // Some legacy messages (for example OCR crop diagnostics) have no
        // timestamp of their own. Associate them with the closest preceding
        // timestamped log line so a cutover window does not silently omit them.
        return Number.isFinite(latestTimestamp) && latestTimestamp >= sinceMs;
    });
};
const allOutLines = readLines(outPath);
const allErrorLines = readLines(errorPath);
const outLines = filterSince(allOutLines);
const errorLines = filterSince(allErrorLines);
const stages = new Map();
const pcdStates = {};
const processingIds = new Set();
const completedIds = new Set();
let transitBeginCount = 0;
let transactionInsertCount = 0;
let invalidOcrCropCount = 0;
let overviewCount = 0;
const overviewDuration = [];
const overviewTargetDistance = [];

for (const line of outLines) {
    if (/\btransit_begin\b/.test(line)) transitBeginCount += 1;
    if (line.includes('process-ocr-crop-skipped') && line.includes('invalid-position')) invalidOcrCropCount += 1;

    const processing = parseJsonMarker(line, '[3d-processing]');
    if (processing) {
        const stage = String(processing.stage || 'unknown');
        const bucket = stages.get(stage) || { count: 0, durationMs: [], totalMs: [], elapsedMs: [] };
        bucket.count += 1;
        if (Number.isFinite(Number(processing.durationMs))) bucket.durationMs.push(Number(processing.durationMs));
        if (Number.isFinite(Number(processing.totalMs))) bucket.totalMs.push(Number(processing.totalMs));
        if (Number.isFinite(Number(processing.elapsedMs))) bucket.elapsedMs.push(Number(processing.elapsedMs));
        stages.set(stage, bucket);
        if (processing.id) processingIds.add(`${processing.lane || ''}:${processing.id}`);
        if (stage === 'completed' && processing.id) completedIds.add(`${processing.lane || ''}:${processing.id}`);
        if (stage === 'pcd_http_fetch') {
            const state = String(processing.state || 'unknown');
            pcdStates[state] = (pcdStates[state] || 0) + 1;
        }
    }

    if (parseJsonMarker(line, '[transaction-stream]')) transactionInsertCount += 1;
    const overview = parseJsonMarker(line, '[overview-snapshot]');
    if (overview && overview.stage === 'completed') {
        overviewCount += 1;
        if (Number.isFinite(Number(overview.durationMs))) overviewDuration.push(Number(overview.durationMs));
        if (Number.isFinite(Number(overview.targetDistanceMs))) overviewTargetDistance.push(Math.abs(Number(overview.targetDistanceMs)));
    }
}

const stageSummary = {};
for (const [stage, bucket] of stages.entries()) {
    stageSummary[stage] = {
        count: bucket.count,
        durationMs: summarize(bucket.durationMs),
        totalMs: summarize(bucket.totalMs),
        elapsedMs: summarize(bucket.elapsedMs),
    };
}

const missingAssetRequests = errorLines.filter((line) => line.includes('[http-404]') && line.includes('/public/')).length;
const summary = {
    contractVersion: 'runtime-log-analysis.v1',
    generatedAt: new Date().toISOString(),
    since: Number.isFinite(sinceMs) ? new Date(sinceMs).toISOString() : null,
    sources: {
        out: { path: outPath, lines: outLines.length, totalLines: allOutLines.length, exists: fs.existsSync(outPath) },
        error: { path: errorPath, lines: errorLines.length, totalLines: allErrorLines.length, exists: fs.existsSync(errorPath) },
    },
    transactions: {
        transitBeginLogCount: transitBeginCount,
        processingIdCount: processingIds.size,
        completedIdCount: completedIds.size,
        transactionInsertCount,
    },
    pcd: { states: pcdStates },
    overview: {
        completedCount: overviewCount,
        durationMs: summarize(overviewDuration),
        absoluteTargetDistanceMs: summarize(overviewTargetDistance),
    },
    ocr: { invalidCropPositionCount: invalidOcrCropCount },
    storage: { missingPublicAssetRequestCount: missingAssetRequests },
    stages: stageSummary,
};

const serialized = `${JSON.stringify(summary, null, 2)}\n`;
if (outputPath) {
    const repositoryRoot = path.resolve(__dirname, '..', '..');
    const allowedRoot = path.resolve(repositoryRoot, 'docs', 'runtime-analysis');
    const resolvedOutput = path.resolve(outputPath);
    if (resolvedOutput !== allowedRoot && !resolvedOutput.startsWith(`${allowedRoot}${path.sep}`)) {
        throw new Error(`Output must stay under ${allowedRoot}`);
    }
    fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
    fs.writeFileSync(resolvedOutput, serialized, 'utf8');
}
process.stdout.write(serialized);
