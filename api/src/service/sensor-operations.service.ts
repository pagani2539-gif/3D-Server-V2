import { SensorEvent } from '../common/sensor-event';
import { Sensor3DConfig } from '../model/sensor3d-config.model';
import { SensorLaneStateModel } from '../model/sensor-lane-state.model';
import { SensorOperationalEventModel } from '../model/sensor-operational-event.model';
import { TransactionProcessingRunModel } from '../model/transaction-processing-run.model';

const EVENT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

const laneKey = (config: Sensor3DConfig) => `${config.sensorServer}|${String(config.lane)}`;
const expiresAt = () => new Date(Date.now() + EVENT_RETENTION_MS);
const numberOrUndefined = (value: any) => {
    const result = Number(value);
    return Number.isFinite(result) ? result : undefined;
};

const appendEvent = async (config: Sensor3DConfig, eventType: string, severity: string, details: any = {}, event?: SensorEvent) => {
    await SensorOperationalEventModel.create({
        eventType,
        severity,
        lane: Number(event && event.lane || config.lane),
        sensorServer: config.sensorServer,
        sensorId: event && event.sensorId,
        transitId: event && event.transitId,
        occurredAt: event && event.occurredAt || new Date(),
        details,
        expiresAt: expiresAt(),
    });
};

const recordConnection = async (config: Sensor3DConfig, connected: boolean, error?: any) => {
    const at = new Date();
    await SensorLaneStateModel.updateOne(
        { key: laneKey(config) },
        {
            $set: {
                lane: config.lane,
                sensorServer: config.sensorServer,
                sensorPort: config.sensorPort,
                connectionStatus: connected ? 'connected' : 'disconnected',
                ...(connected ? { connectedAt: at } : { disconnectedAt: at }),
            },
            $setOnInsert: { key: laneKey(config) },
        },
        { upsert: true }
    ).exec();
    await appendEvent(config, connected ? 'sensor_connected' : 'sensor_disconnected', connected ? 'info' : 'warning', error ? {
        message: error && error.message ? error.message : String(error),
        code: error && error.code,
    } : {});
};

const recordParseIssue = async (config: Sensor3DConfig, stage: string, discardedBytes: number, error?: any) => {
    await SensorLaneStateModel.updateOne(
        { key: laneKey(config) },
        { $setOnInsert: { key: laneKey(config), lane: config.lane, sensorServer: config.sensorServer }, $inc: { parseErrors: 1 } },
        { upsert: true }
    ).exec();
    await appendEvent(config, stage, 'warning', {
        discardedBytes,
        error: error && error.message ? error.message : error ? String(error) : undefined,
    });
};

const recordSensorEvent = async (config: Sensor3DConfig, event: SensorEvent) => {
    const at = event.occurredAt || new Date();
    const set: any = {
        lane: Number(event.lane || config.lane),
        sensorServer: config.sensorServer,
        sensorPort: config.sensorPort,
        sensorId: event.sensorId,
        sensorType: event.sensorType,
        lastEventType: event.type,
    };
    const inc: any = { receivedEvents: 1 };
    if (event.type === 'heartbeat') set.lastHeartbeatAt = at;
    if (event.type === 'sensor_status') {
        set.lastSensorStatusAt = at;
        set.status = event.attributes.status;
        set.alarms = event.attributes.alarms;
        set.photocellStatus = event.attributes.photocell_status;
        set.tailgateMode = event.attributes.tailgate_mode;
    }
    if (event.type === 'traffic_status') {
        set.lastTrafficStatusAt = at;
        set.trafficStatus = event.attributes.status;
        set.averageSpeed = numberOrUndefined(event.attributes.avg_speed);
    }
    if (event.type.indexOf('transit_') === 0) set.lastTransitAt = at;
    if (event.type === 'transit_discard') inc.discardedTransits = 1;

    await SensorLaneStateModel.updateOne(
        { key: laneKey(config) },
        { $set: set, $setOnInsert: { key: laneKey(config) }, $inc: inc },
        { upsert: true }
    ).exec();

    if (event.type === 'transit_discard') {
        await appendEvent(config, event.type, 'warning', event.attributes, event);
    } else if (event.type === 'sensor_status') {
        const healthy = !event.attributes.alarms || /^(0|none|ok|false)$/i.test(event.attributes.alarms);
        // Sensor status is often a vendor-specific numeric code (for example
        // "8" in the live capture), so only a non-empty alarm is treated as an
        // operational event. The raw status remains visible in lane state.
        if (!healthy) await appendEvent(config, event.type, 'warning', event.attributes, event);
    }
};

const getOverview = async (eventLimit = 100) => {
    const [lanes, recentEvents, processing] = await Promise.all([
        SensorLaneStateModel.find({}).sort({ lane: 1 }).lean().exec(),
        SensorOperationalEventModel.find({}).sort({ occurredAt: -1 }).limit(Math.max(1, Math.min(eventLimit, 500))).lean().exec(),
        TransactionProcessingRunModel.aggregate([
            { $match: { updatedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
            { $group: { _id: '$state', count: { $sum: 1 }, oldestUpdatedAt: { $min: '$updatedAt' } } },
            { $sort: { _id: 1 } },
        ]).exec(),
    ]);
    return {
        contractVersion: '3d-operations.v1',
        checkedAt: new Date().toISOString(),
        lanes,
        recentEvents,
        processing: processing.reduce((result: any, item: any) => {
            result[item._id] = { count: item.count, oldestUpdatedAt: item.oldestUpdatedAt };
            return result;
        }, {}),
    };
};

export const SensorOperationsService = { recordConnection, recordParseIssue, recordSensorEvent, getOverview };
