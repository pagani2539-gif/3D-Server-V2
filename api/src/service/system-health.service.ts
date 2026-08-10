import net from 'net';
import mongoose from 'mongoose';
import { ocrServer } from '../config/sensor-3d';
import { Transaction3DModel } from '../model/transaction-3d.model';
import { SensorLaneStateModel } from '../model/sensor-lane-state.model';
import { OverviewTransactionLinkModel } from '../model/overview-transaction-link.model';

export type HealthStatus = 'healthy' | 'degraded' | 'unavailable' | 'unknown' | 'not_configured';

const ACTIVITY_WINDOW_MS = 15 * 60 * 1000;

const withTimeout = <T>(promise: Promise<T>, timeoutMs: number): Promise<T> => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Health check timed out')), timeoutMs);
    promise.then((value) => {
        clearTimeout(timer);
        resolve(value);
    }).catch((error) => {
        clearTimeout(timer);
        reject(error);
    });
});

const unknownService = (detail: string) => ({
    status: 'unknown' as HealthStatus,
    detail,
    lastActivityAt: null,
});

const tcpReachable = async (url: string) => {
    try {
        const parsed = new URL(url);
        const port = Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80));
        return await new Promise<boolean>((resolve) => {
            let settled = false;
            const socket = net.createConnection({ host: parsed.hostname, port }, () => {
                if (settled) return;
                settled = true;
                socket.destroy();
                resolve(true);
            });
            const finish = () => {
                if (settled) return;
                settled = true;
                socket.destroy();
                resolve(false);
            };
            socket.setTimeout(1500, finish);
            socket.once('error', finish);
        });
    } catch (error) {
        return false;
    }
};

const ocrService = async () => {
    const reachable = await tcpReachable(ocrServer);
    return reachable ? {
        status: 'healthy' as HealthStatus,
        detail: 'OCR service port is reachable; no image was submitted',
        lastActivityAt: null,
    } : {
        status: 'unavailable' as HealthStatus,
        detail: 'OCR service port is not reachable',
        lastActivityAt: null,
    };
};

const activityService = async (condition: any, label: string) => {
    try {
        const latest: any = await Transaction3DModel
            .findOne(condition)
            .select({ timestamp: 1, stamp: 1 })
            .sort({ timestamp: -1 })
            .lean()
            .exec();
        const value = latest && (latest.timestamp || latest.stamp);
        const timestamp = value ? new Date(value).getTime() : NaN;
        if (!Number.isFinite(timestamp)) return unknownService(`No ${label} activity has been recorded`);

        const ageMs = Math.max(0, Date.now() - timestamp);
        return {
            status: ageMs <= ACTIVITY_WINDOW_MS ? 'healthy' as HealthStatus : 'unknown' as HealthStatus,
            detail: ageMs <= ACTIVITY_WINDOW_MS
                ? `Recent ${label} data found`
                : `Last ${label} data is older than 15 minutes; activity cannot be confirmed`,
            lastActivityAt: new Date(timestamp).toISOString(),
        };
    } catch (error) {
        return {
            status: 'unknown' as HealthStatus,
            detail: `Unable to read ${label} activity`,
            lastActivityAt: null,
        };
    }
};

const databaseService = async () => {
    const startedAt = Date.now();
    try {
        const connection: any = mongoose.connection;
        if (connection.readyState === 2) {
            await withTimeout(new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('MongoDB connection timed out')), 1500);
                connection.once('connected', () => {
                    clearTimeout(timer);
                    resolve(true);
                });
            }), 1700);
        }
        if (connection.readyState !== 1 || !connection.db) throw new Error('MongoDB connection is not ready');
        await withTimeout(connection.db.admin().ping(), 1500);
        return {
            status: 'healthy' as HealthStatus,
            detail: 'MongoDB ping succeeded',
            lastActivityAt: null,
            latencyMs: Date.now() - startedAt,
        };
    } catch (error) {
        return {
            status: 'unavailable' as HealthStatus,
            detail: 'MongoDB ping failed',
            lastActivityAt: null,
            latencyMs: Date.now() - startedAt,
        };
    }
};

const sensorService = async () => {
    const lanes: any[] = await SensorLaneStateModel.find({}).sort({ lane: 1 }).lean().exec();
    if (!lanes.length) return unknownService('No Sensor connection state has been recorded since this version started');
    const disconnected = lanes.filter((lane) => lane.connectionStatus !== 'connected');
    const latest = lanes.reduce((value: number, lane: any) => Math.max(value, new Date(lane.lastHeartbeatAt || lane.lastTransitAt || lane.updatedAt || 0).getTime()), 0);
    return {
        status: disconnected.length ? 'degraded' as HealthStatus : 'healthy' as HealthStatus,
        detail: disconnected.length ? `${disconnected.length} of ${lanes.length} Sensor lane connections are not connected` : `All ${lanes.length} Sensor lane connections are connected`,
        lastActivityAt: latest ? new Date(latest).toISOString() : null,
        lanes: lanes.map((lane) => ({ lane: lane.lane, status: lane.connectionStatus, lastHeartbeatAt: lane.lastHeartbeatAt, lastTransitAt: lane.lastTransitAt })),
    };
};

const overviewService = async () => {
    const latest: any = await OverviewTransactionLinkModel.findOne({}).sort({ stamp: -1 }).select({ stamp: 1 }).lean().exec();
    if (!latest || !latest.stamp) return unknownService('No Overview snapshot has been linked to a transaction');
    const ageMs = Date.now() - new Date(latest.stamp).getTime();
    return {
        status: ageMs <= ACTIVITY_WINDOW_MS ? 'healthy' as HealthStatus : 'unknown' as HealthStatus,
        detail: ageMs <= ACTIVITY_WINDOW_MS ? 'Recent Overview snapshot found' : 'Last Overview snapshot is older than 15 minutes',
        lastActivityAt: new Date(latest.stamp).toISOString(),
    };
};

const getHealth = async () => {
    const database = await databaseService();
    const [lpr, pcd, ocr, sensor, overview] = await Promise.all([
        activityService({ pathImage: { $exists: true, $ne: '' } }, 'LPR'),
        activityService({ $or: [{ pathPCD: { $exists: true, $ne: '' } }, { pathPCDImage: { $exists: true, $ne: '' } }] }, 'PCD'),
        ocrService(),
        sensorService(),
        overviewService(),
    ]);

    const services = {
        lpr,
        pcd,
        ocr,
        database,
        sensor,
        overview,
        socket: unknownService('Socket.IO status is confirmed by the web client'),
    };
    const statuses = Object.keys(services).map((key) => services[key as keyof typeof services].status);
    const overall: HealthStatus = statuses.some((status) => status === 'unavailable')
        ? 'degraded'
        : statuses.some((status) => status === 'degraded')
            ? 'degraded'
            : statuses.some((status) => status === 'unknown') ? 'unknown' : 'healthy';

    return {
        contractVersion: 'system-health.v1',
        checkedAt: new Date().toISOString(),
        activityWindowMinutes: ACTIVITY_WINDOW_MS / 60000,
        overall,
        services,
    };
};

export const SystemHealthService = { getHealth };
