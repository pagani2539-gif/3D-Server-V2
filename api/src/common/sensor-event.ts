import { parseStringPromise } from 'xml2js';

export type SensorEventType = 'heartbeat' | 'sensor_status' | 'traffic_status' | 'transit_begin' | 'transit_end' | 'transit_discard';

const EVENT_TYPES: SensorEventType[] = ['heartbeat', 'sensor_status', 'traffic_status', 'transit_begin', 'transit_end', 'transit_discard'];

export interface SensorEvent {
    type: SensorEventType;
    sensorId: string;
    sensorType: string;
    transitId: string;
    lane: string;
    occurredAt?: Date;
    attributes: { [key: string]: string };
    sensor: any;
    rawXml: string;
}

const parseOccurredAt = (attributes: any) => {
    const value = attributes.time_iso_ms || attributes.time_iso;
    if (!value) return undefined;
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed : undefined;
};

export const parseSensorEvent = async (rawXml: string): Promise<SensorEvent> => {
    const result = await parseStringPromise(rawXml);
    const sensor = result && result.sensor;
    if (!sensor || !sensor.$) throw new Error('Sensor XML root is missing');
    const type = EVENT_TYPES.find((candidate) => Array.isArray(sensor[candidate]) && sensor[candidate][0] && sensor[candidate][0].$);
    if (!type) throw new Error('Unsupported Sensor event');
    const rawAttributes = sensor[type][0].$ || {};
    const attributes: { [key: string]: string } = {};
    Object.keys(rawAttributes).forEach((key) => { attributes[key] = String(rawAttributes[key]); });
    return {
        type,
        sensorId: String(sensor.$.id || ''),
        sensorType: String(sensor.$.type || ''),
        transitId: String(attributes.id || ''),
        lane: String(attributes.lane || ''),
        occurredAt: parseOccurredAt(attributes),
        attributes,
        sensor,
        rawXml,
    };
};
