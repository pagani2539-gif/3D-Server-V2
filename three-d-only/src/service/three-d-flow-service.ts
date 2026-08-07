import { PcdReadinessConfig, PcdReadinessCoordinator, PcdFetcher } from './pcd-readiness-coordinator';
import { PcdProcessingSummary, SensorEvent, StateChange, TransitRecord } from '../domain/types';
import { TransitStateMachine } from '../domain/transit-state-machine';
import { TransitLifecycleService } from './transit-lifecycle-service';
import { TransitRepository } from '../persistence/transit-repository';
import { StructuredLogger } from '../observability/structured-logger';
import { PcdProcessor, PcdProcessingResult } from '../processing/pcd-processor';
import { MemoryPcdArtifactStore, PcdArtifactStore } from '../storage/pcd-artifact-store';

export interface ThreeDEventPublisher {
    publish(event: '3d.completed', payload: Record<string, unknown>): Promise<void>;
}

export interface ThreeDFlowResult {
    change?: StateChange;
    pcd?: {
        exact: boolean;
        attempts: number;
        state: TransitRecord['state'];
        processing?: PcdProcessingResult;
        storageKey?: string;
    };
}

export class ThreeDFlowService {
    private readonly activePcd = new Set<string>();
    private readonly lifecycle: TransitLifecycleService;

    constructor(
        private readonly repository: TransitRepository,
        private readonly fetcher: PcdFetcher,
        private readonly logger: StructuredLogger = new StructuredLogger(),
        private readonly pcdConfig: PcdReadinessConfig = {},
        private readonly pcdProcessor: PcdProcessor = new PcdProcessor(),
        private readonly artifactStore: PcdArtifactStore = new MemoryPcdArtifactStore(),
        private readonly publisher?: ThreeDEventPublisher,
    ) {
        this.lifecycle = new TransitLifecycleService(repository);
    }

    async handleEvent(event: SensorEvent): Promise<ThreeDFlowResult> {
        const change = await this.lifecycle.apply(event);
        if (!change) return {};
        this.logger.info({
            component: 'three-d-flow',
            stage: 'event-persisted',
            sensorId: event.sensorId,
            transitId: event.attributes.id,
            state: change.record.state,
            outcome: change.reason,
        });
        if (change.record.state !== 'END_RECEIVED' || this.activePcd.has(change.record.key)) return { change };

        this.activePcd.add(change.record.key);
        try {
            const machine = new TransitStateMachine();
            machine.restore(change.record);
            const coordinator = new PcdReadinessCoordinator(
                machine,
                this.fetcher,
                this.logger,
                this.pcdConfig,
                {
                    save: async (record) => {
                        const expectedVersion = record.version || 0;
                        return this.repository.save(record, expectedVersion);
                    },
                },
            );
            const result = await coordinator.waitForExactPcd(change.record);
            const processing = result.exact && result.lastArtifact && result.lastArtifact.body
                ? this.pcdProcessor.process(result.lastArtifact.body, result.record.transitId)
                : undefined;
            let finalRecord = result.record;
            let storageKey: string | undefined;
            if (processing && processing.valid && result.lastArtifact && result.lastArtifact.body) {
                const stored = await this.artifactStore.put({
                    sensorId: finalRecord.sensorId,
                    transitId: finalRecord.transitId,
                    body: result.lastArtifact.body,
                });
                storageKey = stored.key;
                const summary: PcdProcessingSummary = {
                    pointCount: processing.pointCount,
                    fields: processing.fields,
                    warnings: processing.warnings,
                };
                finalRecord = await this.repository.save({
                    ...finalRecord,
                    pcdStorage: stored,
                    pcdProcessing: summary,
                }, finalRecord.version || 0);
                const machine = new TransitStateMachine();
                machine.restore(finalRecord);
                const processingChange = machine.markProcessing(finalRecord);
                finalRecord = await this.repository.save(processingChange.record, finalRecord.version || 0);
                machine.restore(finalRecord);
                const completed = machine.markCompleted(finalRecord);
                finalRecord = await this.repository.save(completed.record, finalRecord.version || 0);
                if (this.publisher) {
                    await this.publisher.publish('3d.completed', {
                        transitId: finalRecord.transitId,
                        sensorId: finalRecord.sensorId,
                        state: finalRecord.state,
                        pcdStorage: finalRecord.pcdStorage,
                        pcdProcessing: finalRecord.pcdProcessing,
                    });
                }
            } else if (processing && !processing.valid) {
                const machine = new TransitStateMachine();
                machine.restore(finalRecord);
                const failed = machine.markProcessingFailed(finalRecord);
                finalRecord = await this.repository.save(failed.record, finalRecord.version || 0);
            }
            return {
                change,
                pcd: { exact: result.exact, attempts: result.attempts, state: finalRecord.state, processing, storageKey },
            };
        } finally {
            this.activePcd.delete(change.record.key);
        }
    }
}
