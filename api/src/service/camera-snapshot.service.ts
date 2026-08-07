import axios from 'axios';
import crypto from 'crypto';
import fs from 'fs-extra';
import moment from 'moment';
import path from 'path';
import { RuntimePaths } from '../config/runtime-paths';

const OVERVIEW_IMAGE_ROOT = RuntimePaths.publicPath('overview', 'images');
const SNAPSHOT_TIMEOUT_MS = 2500;
// Bosch snapshot endpoints can reset connections when polled at 5 requests/sec.
// Keep a usable frame buffer without overloading the camera.
const FRAME_POLL_INTERVAL_MS = 500;
const FRAME_BUFFER_WINDOW_MS = 6000;
const FRAME_MATCH_TIMEOUT_MS = 1500;
const FRAME_MATCH_WINDOW_MS = 600;
const MAX_BUFFER_FRAMES = 40;

interface CapturedFrame {
    sequence: number,
    requestedAt: number,
    receivedAt: number,
    image: Buffer,
    hash: string,
}

interface LaneCaptureState {
    lane: string,
    url: string,
    running: boolean,
    nextSequence: number,
    frames: CapturedFrame[],
    usedSequences: Set<number>,
    usedHashes: Set<string>,
    queue: Promise<any>,
}

const laneStates = new Map<string, LaneCaptureState>();
const laneCapabilities = new Map<string, boolean>();

const wait = (durationMs: number) => new Promise<void>(resolve => setTimeout(resolve, durationMs));

const summarizeCameraError = (error: any) => {
    const rawUrl = error && error.config && error.config.url;
    let url = rawUrl;
    if (rawUrl) {
        try {
            const parsed = new URL(rawUrl);
            parsed.username = '';
            parsed.password = '';
            url = parsed.toString();
        } catch (ignore) {
            url = '[invalid-camera-url]';
        }
    }
    return {
        message: error && error.message ? error.message : String(error),
        code: error && error.code,
        status: error && error.response && error.response.status,
        url: url,
    };
};

const cacheBustedUrl = (url: string, nonce: number) => {
    try {
        const parsed = new URL(url);
        parsed.searchParams.set('_capture', String(nonce));
        return parsed.toString();
    } catch (error) {
        return `${url}${url.indexOf('?') >= 0 ? '&' : '?'}_capture=${nonce}`;
    }
}

const readCameraFrame = async (url: string, sequence: number): Promise<CapturedFrame> => {
    const requestedAt = Date.now();
    const response = await axios.get(cacheBustedUrl(url, sequence), {
        responseType: 'arraybuffer',
        timeout: SNAPSHOT_TIMEOUT_MS,
        headers: {
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
        },
    });
    const receivedAt = Date.now();
    const contentType = String(response.headers && response.headers['content-type'] || '').toLowerCase();
    const image = Buffer.from(response.data);
    if ((!contentType.startsWith('image/') && contentType !== 'application/octet-stream') || image.length === 0) {
        throw new Error(`invalid image response (${contentType || 'unknown'}, ${image.length} bytes)`);
    }
    return {
        sequence,
        requestedAt,
        receivedAt,
        image,
        hash: crypto.createHash('sha256').update(image).digest('hex').slice(0, 16),
    };
}

const trimFrames = (state: LaneCaptureState, now: number) => {
    state.frames = state.frames.filter(frame =>
        frame.receivedAt >= now - FRAME_BUFFER_WINDOW_MS
        && !state.usedSequences.has(frame.sequence)
        && !state.usedHashes.has(frame.hash)
    ).slice(-MAX_BUFFER_FRAMES);
    if (state.usedSequences.size > MAX_BUFFER_FRAMES * 2 || state.usedHashes.size > MAX_BUFFER_FRAMES * 2) {
        state.usedSequences = new Set<number>();
        state.usedHashes = new Set<string>();
    }
}

const startLaneLoop = async (state: LaneCaptureState) => {
    while (state.running) {
        const startedAt = Date.now();
        try {
            const frame = await readCameraFrame(state.url, state.nextSequence++);
            state.frames.push(frame);
            trimFrames(state, frame.receivedAt);
        } catch (error) {
            console.log('[overview-buffer]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: 'frame_failed',
                lane: state.lane,
                durationMs: Date.now() - startedAt,
                error: summarizeCameraError(error),
            }));
        }
        await wait(FRAME_POLL_INTERVAL_MS);
    }
}

const startLaneCapture = (url: string, lane: string | number) => {
    const key = String(lane);
    const current = laneStates.get(key);
    if (current && current.url === url && current.running) return;
    if (current) current.running = false;
    const state: LaneCaptureState = {
        lane: key,
        url,
        running: true,
        nextSequence: 1,
        frames: [],
        usedSequences: new Set<number>(),
        usedHashes: new Set<string>(),
        queue: Promise.resolve(),
    };
    laneStates.set(key, state);
    startLaneLoop(state).catch(error => {
        console.log('[overview-buffer]', JSON.stringify({
            timestamp: new Date().toISOString(),
            stage: 'loop_failed',
            lane: key,
            error: error && error.message ? error.message : String(error),
        }));
    });
}

const setLaneCapability = (lane: string | number, overviewEnabled: boolean) => {
    laneCapabilities.set(String(lane), Boolean(overviewEnabled));
}

const getLaneCapabilities = () => Array.from(laneCapabilities.entries())
    .map(([lane, overviewEnabled]) => ({ lane: Number(lane), overviewEnabled }))
    .sort((left, right) => left.lane - right.lane);

const selectFrame = (state: LaneCaptureState, targetAt: number) => {
    const candidates = state.frames
        .filter(frame => !state.usedSequences.has(frame.sequence))
        .filter(frame => !state.usedHashes.has(frame.hash))
        .map(frame => ({ frame, distance: Math.abs(frame.requestedAt - targetAt) }))
        .filter(item => item.distance <= FRAME_MATCH_WINDOW_MS)
        .sort((left, right) => left.distance - right.distance || left.frame.sequence - right.frame.sequence);
    const selected = candidates.length ? candidates[0].frame : undefined;
    if (selected) {
        state.usedSequences.add(selected.sequence);
        state.usedHashes.add(selected.hash);
    }
    return selected;
}

const waitForFrame = async (state: LaneCaptureState, targetAt: number): Promise<CapturedFrame | undefined> => {
    const deadline = Date.now() + FRAME_MATCH_TIMEOUT_MS;
    while (Date.now() <= deadline) {
        const remainingUntilTarget = targetAt - Date.now();
        if (remainingUntilTarget > 0) await wait(Math.min(remainingUntilTarget, FRAME_POLL_INTERVAL_MS));
        const selected = selectFrame(state, targetAt);
        if (selected) return selected;
        await wait(FRAME_POLL_INTERVAL_MS);
    }
    return undefined;
}

const enqueue = <T>(state: LaneCaptureState, task: () => Promise<T>) => {
    const result = state.queue.then(task, task);
    state.queue = result.then(() => undefined, () => undefined);
    return result;
}

const captureOverview = async (url: string, lane: string | number, sensorId: string, timeIso: string, delayMs: number = 0, eventAtMs?: number) => {
    const safeDelay = Math.max(0, Math.min(10000, Number(delayMs) || 0));
    const state = laneStates.get(String(lane));
    if (!state || state.url !== url || !state.running) startLaneCapture(url, lane);
    const activeState = laneStates.get(String(lane));
    if (!activeState) return undefined;

    return enqueue(activeState, async () => {
        const date = moment(timeIso);
        const directory = path.join(OVERVIEW_IMAGE_ROOT, date.format('YYYY'), date.format('MM'), date.format('DD'), `Lane${lane}`);
        const filename = `${date.format('YYYY_MM_DD_T_HH_mm_ss')}-${sensorId}.jpg`;
        const destination = path.join(directory, filename);
        const temporary = `${destination}.part`;
        await fs.ensureDir(directory);
        if (await fs.pathExists(destination)) return RuntimePaths.toStoredPublicPath(destination);

        const startedAt = Date.now();
        const eventTime = Number(eventAtMs);
        const targetAt = (Number.isFinite(eventTime) ? eventTime : startedAt) + safeDelay;
        try {
            let frame = await waitForFrame(activeState, targetAt);
            let source = 'buffer';
            if (!frame) {
                source = 'direct-fallback';
                frame = await readCameraFrame(url, activeState.nextSequence++);
            }
            await fs.writeFile(temporary, frame.image);
            await fs.move(temporary, destination, { overwrite: false });
            console.log('[overview-snapshot]', JSON.stringify({
                timestamp: new Date().toISOString(),
                stage: 'completed',
                id: sensorId,
                lane: lane,
                path: RuntimePaths.toStoredPublicPath(destination),
                bytes: frame.image.length,
                durationMs: Date.now() - startedAt,
                source: source,
                frameSequence: frame.sequence,
                frameHash: frame.hash,
                targetAt: new Date(targetAt).toISOString(),
                targetDistanceMs: frame.requestedAt - targetAt,
                frameRequestedAt: new Date(frame.requestedAt).toISOString(),
                frameReceivedAt: new Date(frame.receivedAt).toISOString(),
                frameAgeMs: Date.now() - frame.receivedAt,
            }));
            return RuntimePaths.toStoredPublicPath(destination);
        } catch (error) {
            await fs.remove(temporary).catch(() => undefined);
            console.log('[overview-snapshot]', JSON.stringify({ timestamp: new Date().toISOString(), stage: 'failed', id: sensorId, lane: lane, durationMs: Date.now() - startedAt, error: summarizeCameraError(error) }));
            return undefined;
        }
    });
}

export const CameraSnapshotService = {
    captureOverview: captureOverview,
    startLaneCapture: startLaneCapture,
    setLaneCapability: setLaneCapability,
    getLaneCapabilities: getLaneCapabilities,
};
