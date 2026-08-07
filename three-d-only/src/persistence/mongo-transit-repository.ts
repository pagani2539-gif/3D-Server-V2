import { TransitRecord } from '../domain/types';
import { ConcurrencyConflictError, TransitRepository } from './transit-repository';

export interface MongoTransitCollection {
    findOne(query: Record<string, unknown>): Promise<Record<string, unknown> | null | undefined>;
    insertOne(document: Record<string, unknown>): Promise<unknown>;
    replaceOne(query: Record<string, unknown>, replacement: Record<string, unknown>): Promise<{ matchedCount?: number; modifiedCount?: number }>;
    createIndex(keys: Record<string, 1 | -1>, options?: { unique?: boolean; name?: string }): Promise<unknown>;
}

const clone = (record: TransitRecord): TransitRecord => JSON.parse(JSON.stringify(record)) as TransitRecord;

const domainRecord = (document: Record<string, unknown>): TransitRecord => {
    const copy = { ...document };
    // MongoDB adds `_id` to inserted documents. It is storage metadata and
    // must never be copied into a replacement document or the immutable field
    // can be changed during optimistic updates.
    delete copy._id;
    return clone(copy as unknown as TransitRecord);
};

export class MongoTransitRepository implements TransitRepository {
    constructor(private readonly collection: MongoTransitCollection) {}

    async ensureIndexes(): Promise<void> {
        await this.collection.createIndex({ key: 1 }, { unique: true, name: 'uniq_3d_transit_key' });
        await this.collection.createIndex({ sensorId: 1, transitId: 1 }, { unique: true, name: 'uniq_3d_sensor_transit' });
    }

    async get(key: string): Promise<TransitRecord | undefined> {
        const document = await this.collection.findOne({ key });
        return document ? domainRecord(document) : undefined;
    }

    async save(record: TransitRecord, expectedVersion?: number): Promise<TransitRecord> {
        if (expectedVersion === undefined) {
            try {
                await this.collection.insertOne({ ...clone(record), version: 1 });
            } catch (error) {
                if (error && typeof error === 'object' && (error as { code?: number }).code === 11000) {
                    throw new ConcurrencyConflictError(record.key);
                }
                throw error;
            }
            return (await this.get(record.key)) as TransitRecord;
        }

        const next = { ...clone(record), version: expectedVersion + 1 };
        const result = await this.collection.replaceOne({ key: record.key, version: expectedVersion }, next);
        if (Number(result.matchedCount || 0) !== 1) throw new ConcurrencyConflictError(record.key);
        return next;
    }
}
