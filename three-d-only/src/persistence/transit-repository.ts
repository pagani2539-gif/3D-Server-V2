import { TransitRecord } from '../domain/types';

export class ConcurrencyConflictError extends Error {
    constructor(key: string) {
        super(`Transit record changed while saving: ${key}`);
        this.name = 'ConcurrencyConflictError';
    }
}

export interface TransitRepository {
    get(key: string): Promise<TransitRecord | undefined>;
    save(record: TransitRecord, expectedVersion?: number): Promise<TransitRecord>;
}

const clone = (record: TransitRecord): TransitRecord => JSON.parse(JSON.stringify(record)) as TransitRecord;

export class InMemoryTransitRepository implements TransitRepository {
    private readonly records = new Map<string, TransitRecord>();

    async get(key: string): Promise<TransitRecord | undefined> {
        const record = this.records.get(key);
        return record ? clone(record) : undefined;
    }

    async save(record: TransitRecord, expectedVersion?: number): Promise<TransitRecord> {
        const current = this.records.get(record.key);
        const currentVersion = current ? (current.version || 0) : 0;
        if (expectedVersion !== undefined && currentVersion !== expectedVersion) {
            throw new ConcurrencyConflictError(record.key);
        }
        const saved = clone({ ...record, version: currentVersion + 1 });
        this.records.set(record.key, saved);
        return clone(saved);
    }
}
