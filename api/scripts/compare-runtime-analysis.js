const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const valueAfter = (flag) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
};
const baselinePath = path.resolve(valueAfter('--baseline') || '');
const postPath = path.resolve(valueAfter('--post') || '');
const outputPath = valueAfter('--output');
if (!fs.existsSync(baselinePath)) throw new Error(`Baseline file not found: ${baselinePath}`);
if (!fs.existsSync(postPath)) throw new Error(`Post-cutover file not found: ${postPath}`);

const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
const post = JSON.parse(fs.readFileSync(postPath, 'utf8'));
const percentChange = (before, after) => Number.isFinite(before) && before !== 0 && Number.isFinite(after)
    ? Number((((after - before) / before) * 100).toFixed(2))
    : null;
const metric = (stage, field) => {
    const before = baseline.stages && baseline.stages[stage] && baseline.stages[stage][field] || {};
    const after = post.stages && post.stages[stage] && post.stages[stage][field] || {};
    return {
        baseline: { count: before.count || 0, median: before.median ?? null, p95: before.p95 ?? null, max: before.max ?? null },
        post: { count: after.count || 0, median: after.median ?? null, p95: after.p95 ?? null, max: after.max ?? null },
        changePercent: { median: percentChange(before.median, after.median), p95: percentChange(before.p95, after.p95) },
    };
};

const summary = {
    contractVersion: 'runtime-comparison.v1',
    generatedAt: new Date().toISOString(),
    baseline: { path: baselinePath, since: baseline.since, completed: baseline.transactions && baseline.transactions.completedIdCount },
    post: { path: postPath, since: post.since, completed: post.transactions && post.transactions.completedIdCount },
    sampleWarning: (post.transactions && post.transactions.completedIdCount || 0) < 100
        ? 'Post-cutover sample is below 100 completed transactions; p95 is preliminary'
        : null,
    integrity: {
        postTransactionInserts: post.transactions && post.transactions.transactionInsertCount,
        postCompleted: post.transactions && post.transactions.completedIdCount,
        postPcdExactMatch: post.pcd && post.pcd.states && post.pcd.states['exact-match'] || 0,
        postPcdMismatch: post.pcd && post.pcd.states && post.pcd.states.mismatch || 0,
        postMissingAssets: post.storage && post.storage.missingPublicAssetRequestCount || 0,
    },
    timings: {
        transactionCompletionMs: metric('completed', 'totalMs'),
        ocrMs: metric('ocr', 'durationMs'),
        mongoSaveMs: metric('mongo_save', 'durationMs'),
        pcdHttpFetchMs: metric('pcd_http_fetch', 'durationMs'),
        pcdBackfillMs: metric('pcd_backfill_completed', 'elapsedMs'),
        overviewMs: {
            baseline: baseline.overview && baseline.overview.durationMs,
            post: post.overview && post.overview.durationMs,
        },
    },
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
