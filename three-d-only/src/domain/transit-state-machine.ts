import { SensorEvent, StateChange, TransitRecord, TransitState } from './types';

const transitIdOf = (event: SensorEvent): string => event.attributes.id || '';
const keyOf = (sensorId: string, transitId: string): string => `${sensorId}:${transitId}`;

export const transitKey = keyOf;

const now = (): string => new Date().toISOString();

export class TransitStateMachine {
    private readonly records = new Map<string, TransitRecord>();

    restore(record: TransitRecord): void {
        this.records.set(record.key, record);
    }

    apply(event: SensorEvent): StateChange | undefined {
        if (!event.type.startsWith('transit_')) return undefined;
        const transitId = transitIdOf(event);
        if (!transitId) {
            throw new Error(`Transit event ${event.type} has no id`);
        }
        const key = keyOf(event.sensorId, transitId);
        const existing = this.records.get(key);
        const timestamp = now();

        if (event.type === 'transit_begin') {
            if (existing) {
                existing.begin = existing.begin || event;
                existing.updatedAt = timestamp;
                return { record: existing, changed: false, reason: 'duplicate-begin' };
            }
            const record: TransitRecord = {
                key,
                sensorId: event.sensorId,
                transitId,
                lane: event.attributes.lane,
                state: 'WAITING_END',
                begin: event,
                createdAt: timestamp,
                updatedAt: timestamp,
            };
            this.records.set(key, record);
            return { record, changed: true, reason: 'begin-received' };
        }

        if (event.type === 'transit_discard') {
            const record = existing || {
                key,
                sensorId: event.sensorId,
                transitId,
                lane: event.attributes.lane,
                state: 'DISCARDED' as TransitState,
                createdAt: timestamp,
                updatedAt: timestamp,
            };
            if (record.state === 'COMPLETED') {
                return { record, changed: false, reason: 'late-discard-after-completion' };
            }
            record.discard = event;
            record.state = 'DISCARDED';
            record.updatedAt = timestamp;
            this.records.set(key, record);
            return { record, changed: true, reason: 'discard-received' };
        }

        const record = existing || {
            key,
            sensorId: event.sensorId,
            transitId,
            lane: event.attributes.lane,
            state: 'END_RECEIVED' as TransitState,
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        if (record.state === 'DISCARDED' || record.state === 'COMPLETED') {
            return { record, changed: false, reason: `end-ignored-in-${record.state.toLowerCase()}` };
        }
        record.end = record.end || event;
        record.lane = record.lane || event.attributes.lane;
        record.state = 'END_RECEIVED';
        record.updatedAt = timestamp;
        this.records.set(key, record);
        return { record, changed: true, reason: 'end-received' };
    }

    markPcd(record: TransitRecord, exact: boolean, pcd: TransitRecord['pcd']): StateChange {
        if (record.state === 'DISCARDED' || record.state === 'COMPLETED') {
            return { record, changed: false, reason: `pcd-ignored-in-${record.state.toLowerCase()}` };
        }
        record.pcd = pcd;
        record.state = exact ? 'PCD_VERIFIED' : 'WAITING_PCD';
        record.updatedAt = now();
        return { record, changed: true, reason: exact ? 'pcd-exact-match' : 'pcd-not-exact' };
    }

    markProcessing(record: TransitRecord): StateChange {
        if (record.state !== 'PCD_VERIFIED') return { record, changed: false, reason: 'processing-requires-verified-pcd' };
        record.state = 'PROCESSING';
        record.updatedAt = now();
        return { record, changed: true, reason: 'processing-started' };
    }

    markPcdFailed(record: TransitRecord): StateChange {
        if (record.state === 'DISCARDED' || record.state === 'COMPLETED') {
            return { record, changed: false, reason: `pcd-failure-ignored-in-${record.state.toLowerCase()}` };
        }
        record.state = 'PCD_FAILED';
        record.updatedAt = now();
        return { record, changed: true, reason: 'pcd-retry-deadline-exceeded' };
    }

    markProcessingFailed(record: TransitRecord): StateChange {
        if (record.state === 'DISCARDED' || record.state === 'COMPLETED') {
            return { record, changed: false, reason: `processing-failure-ignored-in-${record.state.toLowerCase()}` };
        }
        record.state = 'PROCESSING_FAILED';
        record.updatedAt = now();
        return { record, changed: true, reason: 'pcd-processing-invalid' };
    }

    markCompleted(record: TransitRecord): StateChange {
        if (record.state !== 'PROCESSING') return { record, changed: false, reason: 'completion-requires-processing' };
        record.state = 'COMPLETED';
        record.updatedAt = now();
        return { record, changed: true, reason: 'processing-completed' };
    }

    get(sensorId: string, transitId: string): TransitRecord | undefined {
        return this.records.get(keyOf(sensorId, transitId));
    }
}
