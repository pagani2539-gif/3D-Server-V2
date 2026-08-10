export interface SensorXmlFrameBatch {
    frames: string[];
    discardedBytes: number;
    overflowed: boolean;
}

const SENSOR_START = '<sensor';
const SENSOR_END = '</sensor>';
const findSensorStart = (value: string, from = 0) => {
    const relative = value.slice(from).search(/<sensor(?=\s|>)/);
    return relative < 0 ? -1 : from + relative;
};

export class SensorXmlFramer {
    private buffer = '';
    private readonly maxBufferLength: number;

    constructor(maxBufferLength = 2 * 1024 * 1024) {
        this.maxBufferLength = maxBufferLength;
    }

    push(chunk: Buffer | string): SensorXmlFrameBatch {
        this.buffer += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
        const frames: string[] = [];
        let discardedBytes = 0;
        let overflowed = false;

        while (this.buffer.length) {
            const start = findSensorStart(this.buffer);
            if (start < 0) {
                // Keep the complete token too: when a TCP chunk ends exactly at
                // "<sensor", the following chunk supplies the required space or
                // closing bracket used by findSensorStart's boundary check.
                const retainedLength = Math.min(this.buffer.length, SENSOR_START.length);
                discardedBytes += this.buffer.length - retainedLength;
                this.buffer = this.buffer.slice(-retainedLength);
                break;
            }
            if (start > 0) {
                discardedBytes += start;
                this.buffer = this.buffer.slice(start);
            }

            const end = this.buffer.indexOf(SENSOR_END);
            const nextStart = findSensorStart(this.buffer, SENSOR_START.length);
            if (nextStart >= 0 && (end < 0 || nextStart < end)) {
                discardedBytes += nextStart;
                this.buffer = this.buffer.slice(nextStart);
                continue;
            }
            if (end < 0) break;

            const frameEnd = end + SENSOR_END.length;
            frames.push(this.buffer.slice(0, frameEnd));
            this.buffer = this.buffer.slice(frameEnd);
        }

        if (this.buffer.length > this.maxBufferLength) {
            discardedBytes += this.buffer.length;
            this.buffer = '';
            overflowed = true;
        }

        return { frames, discardedBytes, overflowed };
    }

    reset() {
        const discardedBytes = this.buffer.length;
        this.buffer = '';
        return discardedBytes;
    }

    pendingLength() {
        return this.buffer.length;
    }
}
