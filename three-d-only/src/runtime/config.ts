export interface ThreeDRuntimeConfig {
    mongoUri: string;
    mongoDb: string;
    mongoCollection: string;
}

export class RuntimeConfigError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'RuntimeConfigError';
    }
}

const required = (env: NodeJS.ProcessEnv, name: string): string => {
    const value = env[name];
    if (!value || !value.trim()) throw new RuntimeConfigError(`Missing required environment variable: ${name}`);
    return value.trim();
};

export const loadRuntimeConfig = (env: NodeJS.ProcessEnv = process.env): ThreeDRuntimeConfig => ({
    mongoUri: required(env, 'THREE_D_MONGO_URI'),
    mongoDb: required(env, 'THREE_D_MONGO_DB'),
    mongoCollection: env.THREE_D_MONGO_COLLECTION && env.THREE_D_MONGO_COLLECTION.trim()
        ? env.THREE_D_MONGO_COLLECTION.trim()
        : 'three_d_transits',
});
