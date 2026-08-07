import { MongoClientFactory, MongoClientLike, MongoDatabaseLike } from './mongo-runtime';

export class NativeMongoClientFactory implements MongoClientFactory {
    create(uri: string): MongoClientLike {
        // Loaded at runtime so the isolated source can be typechecked without
        // importing the legacy application's Mongo dependency.
        // The new project's package.json declares mongodb as its own dependency.
        const mongodb = require('mongodb') as { MongoClient: new (connectionString: string) => { connect(): Promise<void>; db(name: string): unknown; close(): Promise<void> } };
        const client = new mongodb.MongoClient(uri);
        return {
            connect: () => client.connect(),
            db: (name: string): MongoDatabaseLike => {
                const database = client.db(name) as {
                    collection(collectionName: string): {
                        findOne(query: Record<string, unknown>): Promise<Record<string, unknown> | null | undefined>;
                        insertOne(document: Record<string, unknown>): Promise<unknown>;
                        replaceOne(query: Record<string, unknown>, replacement: Record<string, unknown>): Promise<{ matchedCount?: number; modifiedCount?: number }>;
                        createIndex(keys: Record<string, 1 | -1>, options?: { unique?: boolean; name?: string }): Promise<unknown>;
                    };
                    command(command: Record<string, unknown>): Promise<unknown>;
                };
                return {
                    collection: (collectionName) => database.collection(collectionName),
                    command: (command) => database.command(command),
                };
            },
            close: () => client.close(),
        };
    }
}
