import { MongoTransitCollection, MongoTransitRepository } from '../persistence/mongo-transit-repository';
import { TransitRepository } from '../persistence/transit-repository';

export interface MongoDatabaseLike {
    collection(name: string): MongoTransitCollection;
    command(command: Record<string, unknown>): Promise<unknown>;
}

export interface MongoClientLike {
    connect(): Promise<void>;
    db(name: string): MongoDatabaseLike;
    close(): Promise<void>;
}

export interface MongoClientFactory {
    create(uri: string): MongoClientLike;
}

export interface MongoRuntimeHealth {
    state: 'stopped' | 'starting' | 'ready' | 'error';
    lastError?: string;
}

export class MongoRuntime {
    private client: MongoClientLike | undefined;
    private repository: MongoTransitRepository | undefined;
    private healthState: MongoRuntimeHealth = { state: 'stopped' };

    constructor(
        private readonly factory: MongoClientFactory,
        private readonly uri: string,
        private readonly databaseName: string,
        private readonly collectionName: string,
    ) {}

    async start(): Promise<TransitRepository> {
        if (this.repository) return this.repository;
        this.healthState = { state: 'starting' };
        try {
            this.client = this.factory.create(this.uri);
            await this.client.connect();
            const database = this.client.db(this.databaseName);
            await database.command({ ping: 1 });
            this.repository = new MongoTransitRepository(database.collection(this.collectionName));
            await this.repository.ensureIndexes();
            this.healthState = { state: 'ready' };
            return this.repository;
        } catch (error) {
            this.healthState = {
                state: 'error',
                lastError: error instanceof Error ? error.message : String(error),
            };
            if (this.client) await this.client.close().catch(() => undefined);
            this.client = undefined;
            this.repository = undefined;
            throw error;
        }
    }

    health(): MongoRuntimeHealth {
        return { ...this.healthState };
    }

    async stop(): Promise<void> {
        if (this.client) await this.client.close();
        this.client = undefined;
        this.repository = undefined;
        this.healthState = { state: 'stopped' };
    }
}
