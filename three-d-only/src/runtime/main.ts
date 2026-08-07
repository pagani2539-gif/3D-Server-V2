import { PcdHttpAdapter } from '../adapters/pcd-http-adapter';
import { FilePcdArtifactStore } from '../storage/pcd-artifact-store';
import { StructuredLogger } from '../observability/structured-logger';
import { HealthServer } from './health-server';
import { loadApplicationConfig } from './application-config';
import { loadRuntimeConfig } from './config';
import { MongoRuntime } from './mongo-runtime';
import { NativeMongoClientFactory } from './native-mongo-factory';
import { ThreeDApiServer } from './three-d-api-server';
import { ThreeDApplication } from './three-d-application';

const main = async (): Promise<void> => {
    const logger = new StructuredLogger();
    const runtimeConfig = loadRuntimeConfig();
    const applicationConfig = loadApplicationConfig();

    if (applicationConfig.wimEnabled) {
        throw new Error('THREE_D_WIM_ENABLED must remain false until the canary gate is approved');
    }

    const mongo = new MongoRuntime(
        new NativeMongoClientFactory(),
        runtimeConfig.mongoUri,
        runtimeConfig.mongoDb,
        runtimeConfig.mongoCollection,
    );
    const repository = await mongo.start();
    const pcdFetcher = new PcdHttpAdapter({
        baseUrl: applicationConfig.pcdUrl,
        username: applicationConfig.pcdUser,
        password: applicationConfig.pcdPassword,
    });
    const artifactStore = new FilePcdArtifactStore(applicationConfig.artifactRoot);
    const application = new ThreeDApplication(
        {
            sensor: { host: applicationConfig.sensorHost, port: applicationConfig.sensorPort },
            pcd: {},
        },
        mongo,
        pcdFetcher,
        logger,
        artifactStore,
    );
    const api = new ThreeDApiServer(repository);
    const health = new HealthServer({ health: () => application.health() });
    let stopping = false;
    const stop = async (signal: string): Promise<void> => {
        if (stopping) return;
        stopping = true;
        logger.info({ component: 'three-d-runtime', stage: 'stopping', outcome: signal });
        await application.stop();
        await api.stop();
        await health.stop();
        logger.info({ component: 'three-d-runtime', stage: 'stopped', outcome: 'clean' });
    };

    process.once('SIGINT', () => { void stop('SIGINT'); });
    process.once('SIGTERM', () => { void stop('SIGTERM'); });

    try {
        await application.start();
        await api.start(applicationConfig.apiPort);
        await health.start(applicationConfig.healthPort);
        logger.info({
            component: 'three-d-runtime',
            stage: 'ready',
            outcome: 'shadow-mode',
            details: {
                apiPort: applicationConfig.apiPort,
                healthPort: applicationConfig.healthPort,
                wimEnabled: applicationConfig.wimEnabled,
            },
        });
    } catch (error) {
        await stop('startup-error');
        throw error;
    }
};

void main().catch((error) => {
    process.stderr.write(`${JSON.stringify({
        timestamp: new Date().toISOString(),
        component: 'three-d-runtime',
        stage: 'startup-failed',
        outcome: 'error',
        details: { error: error instanceof Error ? error.message : String(error) },
    })}\n`);
    process.exitCode = 1;
});
