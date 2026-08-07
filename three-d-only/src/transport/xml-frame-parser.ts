import { SensorEvent, SensorEventType } from '../domain/types';

const EVENT_TYPES: SensorEventType[] = [
    'heartbeat',
    'sensor_status',
    'traffic_status',
    'transit_begin',
    'transit_end',
    'transit_discard',
];

const decodeXml = (value: string): string => value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const parseAttributes = (text: string): Record<string, string> => {
    const attributes: Record<string, string> = {};
    const matcher = /([A-Za-z_][A-Za-z0-9_.:-]*)\s*=\s*("[^"]*"|'[^']*')/g;
    let match: RegExpExecArray | null;
    while ((match = matcher.exec(text)) !== null) {
        attributes[match[1]] = decodeXml(match[2].slice(1, -1));
    }
    return attributes;
};

export const extractSensorFrames = (buffer: string): { frames: string[]; remainder: string } => {
    const frames: string[] = [];
    let remaining = buffer;
    while (true) {
        const start = remaining.indexOf('<sensor');
        if (start < 0) return { frames, remainder: remaining.slice(-32) };
        if (start > 0) remaining = remaining.slice(start);
        const end = remaining.indexOf('</sensor>');
        if (end < 0) return { frames, remainder: remaining };
        const frameEnd = end + '</sensor>'.length;
        frames.push(remaining.slice(0, frameEnd));
        remaining = remaining.slice(frameEnd);
    }
};

export const parseSensorFrame = (rawXml: string, receivedAt: string = new Date().toISOString()): SensorEvent[] => {
    const rootMatch = rawXml.match(/<sensor\b([^>]*)>/i);
    const sensorAttributes = rootMatch ? parseAttributes(rootMatch[1]) : {};
    const sensorId = sensorAttributes.id || '';
    const events: SensorEvent[] = [];
    const eventMatcher = /<(heartbeat|sensor_status|traffic_status|transit_begin|transit_end|transit_discard)\b([^>]*?)(?:\/>|>[^<]*<\/\1\s*>)/gi;
    let match: RegExpExecArray | null;
    while ((match = eventMatcher.exec(rawXml)) !== null) {
        const type = match[1].toLowerCase() as SensorEventType;
        if (!EVENT_TYPES.includes(type)) continue;
        events.push({
            sensorId,
            type,
            attributes: parseAttributes(match[2]),
            receivedAt,
            rawXml,
        });
    }
    return events;
};

export class XmlFrameBuffer {
    private buffer = '';

    push(chunk: string | Buffer): SensorEvent[] {
        this.buffer += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : chunk;
        const extracted = extractSensorFrames(this.buffer);
        this.buffer = extracted.remainder;
        const receivedAt = new Date().toISOString();
        return extracted.frames.flatMap((frame) => parseSensorFrame(frame, receivedAt));
    }

    pendingBytes(): number {
        return Buffer.byteLength(this.buffer, 'utf8');
    }
}
