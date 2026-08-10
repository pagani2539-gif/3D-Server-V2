const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');
const { SensorXmlFramer } = require('../dist/common/sensor-xml-framer');
const { parseSensorEvent } = require('../dist/common/sensor-event');

const args = process.argv.slice(2);
const valueAfter = (flag) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
};
const outputPath = valueAfter('--output');
const repetitions = Math.max(1, Number(valueAfter('--repetitions') || 100));
const runs = Math.max(3, Number(valueAfter('--runs') || 10));
const capturePath = path.resolve(__dirname, '..', '..', 'docs', '3d-sensor-live-2026-08-06.log');
const rawCapture = fs.readFileSync(capturePath, 'utf8');
const frames = rawCapture.match(/<sensor\b[^\r\n]*<\/sensor>/g) || [];
const stream = frames.join('').repeat(repetitions);
const chunkPattern = [1, 7, 64, 3, 511, 19, 2048, 2, 97, 4096];

const percentile = (values, ratio) => {
    const sorted = [...values].sort((left, right) => left - right);
    return sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)];
};
const summarize = (values) => ({ median: Number(percentile(values, 0.5).toFixed(3)), p95: Number(percentile(values, 0.95).toFixed(3)), max: Number(Math.max(...values).toFixed(3)) });

async function replay() {
    const framer = new SensorXmlFramer();
    const replayed = [];
    let offset = 0;
    let chunkIndex = 0;
    while (offset < stream.length) {
        const size = chunkPattern[chunkIndex % chunkPattern.length];
        replayed.push(...framer.push(stream.slice(offset, offset + size)).frames);
        offset += size;
        chunkIndex += 1;
    }
    if (framer.pendingLength()) throw new Error(`Replay left ${framer.pendingLength()} buffered bytes`);
    if (replayed.length !== frames.length * repetitions) throw new Error(`Expected ${frames.length * repetitions} frames, received ${replayed.length}`);
    await Promise.all(replayed.map(parseSensorEvent));
    return replayed.length;
}

async function run() {
    const durations = [];
    let eventsPerRun = 0;
    for (let index = 0; index < runs; index += 1) {
        const startedAt = performance.now();
        eventsPerRun = await replay();
        durations.push(performance.now() - startedAt);
    }
    const throughput = durations.map((duration) => eventsPerRun / (duration / 1000));
    const result = {
        contractVersion: 'sensor-replay-benchmark.v1',
        generatedAt: new Date().toISOString(),
        source: { path: capturePath, capturedEvents: frames.length },
        workload: { runs, repetitions, eventsPerRun, bytesPerRun: Buffer.byteLength(stream), chunkPattern },
        durationMs: summarize(durations),
        eventsPerSecond: summarize(throughput),
        validation: { exactFrameCount: true, allXmlParsed: true, pendingBytes: 0 },
    };
    const serialized = `${JSON.stringify(result, null, 2)}\n`;
    if (outputPath) {
        const repositoryRoot = path.resolve(__dirname, '..', '..');
        const allowedRoot = path.resolve(repositoryRoot, 'docs', 'runtime-analysis');
        const resolvedOutput = path.resolve(outputPath);
        if (resolvedOutput !== allowedRoot && !resolvedOutput.startsWith(`${allowedRoot}${path.sep}`)) throw new Error(`Output must stay under ${allowedRoot}`);
        fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
        fs.writeFileSync(resolvedOutput, serialized, 'utf8');
    }
    process.stdout.write(serialized);
}

run().catch((error) => {
    process.stderr.write(`${error && error.stack ? error.stack : error}\n`);
    process.exitCode = 1;
});
