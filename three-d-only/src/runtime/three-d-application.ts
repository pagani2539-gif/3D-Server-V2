import { SensorTcpClient, SensorTcpConfig } from '../transport/sensor-tcp-client';
import { MongoRuntime } from './mongo-runtime';
import { PcdFetcher, PcdReadinessConfig } from '../service/pcd-readiness-coordinator';
import { ThreeDFlowService } from '../service/three-d-flow-service';
import { StructuredLogger } from '../observability/structured-logger';
import { PcdArtifactStore } from '../storage/pcd-artifact-store';

export interface ThreeDApplicationConfig {
    sensor: SensorTcpConfig;
    pcd: PcdReadinessConfig;
}

export class ThreeDApplication {
    private tcpClient: SensorTcpClient | undefined;
    private flow: ThreeDFlowService | undefined;

    constructor(
        private readonly config: ThreeDApplicationConfig,
        private readonly mongo: MongoRuntime,
        private readonly pcdFetcher: PcdFetcher,
        private readonly logger: StructuredLogger = new StructuredLogger(),
        private readonly artifactStore?: PcdArtifactStore,
    ) {}

    async start(): Promise<void> {
        const repository = await this.mongo.start();
        this.flow = new ThreeDFlowService(
            repository,
            this.pcdFetcher,
            this.logger,
            this.config.pcd,
            undefined,
            this.artifactStore,
        );
        this.tcpClient = new SensorTcpClient(this.config.sensor, (events) => {
            events.forEach((event) => {
                if (!this.flow) return;
                void this.flow.handleEvent(event).catch((error) => {
                    this.logger.info({
                        component: 'three-d-application',
                        stage: 'event-processing-error',
                        sensorId: event.sensorId,
                        transitId: event.attributes.id,
                        outcome: 'error',
                        details: { error: error instanceof Error ? error.message : String(error) },
                    });
                });
            });
        }, this.logger);
        this.tcpClient.start();
    }

    async stop(): Promise<void> {
        if (this.tcpClient) this.tcpClient.stop();
        this.tcpClient = undefined;
        this.flow = undefined;
        await this.mongo.stop();
    }

    health(): Record<string, unknown> {
        return { mongo: this.mongo.health(), tcp: this.tcpClient ? 'running' : 'stopped' };
    }
}
