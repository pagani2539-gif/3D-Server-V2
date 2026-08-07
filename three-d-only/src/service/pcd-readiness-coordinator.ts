import { PcdArtifactResult, TransitRecord } from '../domain/types';
import { TransitStateMachine } from '../domain/transit-state-machine';
import { StructuredLogger } from '../observability/structured-logger';

export interface PcdFetcher {
    fetchByTransitId(transitId: string): Promise<PcdArtifactResult>;
}

export interface PcdReadinessConfig {
    maxAttempts?: number;
    maxWaitMs?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
}

export interface PcdReadinessResult {
    record: TransitRecord;
    attempts: number;
    exact: boolean;
    lastArtifact?: PcdArtifactResult;
}

export interface PcdRecordPersister {
    save(record: TransitRecord): Promise<TransitRecord>;
}

const persistableArtifact = (artifact: PcdArtifactResult): PcdArtifactResult => {
    const copy = { ...artifact };
    delete copy.body;
    return copy;
};

const wait = (durationMs: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, durationMs));

export class PcdReadinessCoordinator {
    private readonly maxAttempts: number;
    private readonly maxWaitMs: number;
    private readonly initialDelayMs: number;
    private readonly maxDelayMs: number;

    constructor(
        private readonly stateMachine: TransitStateMachine,
        private readonly fetcher: PcdFetcher,
        private readonly logger: StructuredLogger = new StructuredLogger(),
        config: PcdReadinessConfig = {},
        private readonly persister?: PcdRecordPersister,
    ) {
        this.maxAttempts = config.maxAttempts || 10;
        this.maxWaitMs = config.maxWaitMs || 180000;
        this.initialDelayMs = config.initialDelayMs === undefined ? 1000 : config.initialDelayMs;
        this.maxDelayMs = config.maxDelayMs || 10000;
    }

    async waitForExactPcd(record: TransitRecord): Promise<PcdReadinessResult> {
        const startedAt = Date.now();
        let attempts = 0;
        let delayMs = this.initialDelayMs;
        let lastArtifact: PcdArtifactResult | undefined;

        while (attempts < this.maxAttempts && Date.now() - startedAt <= this.maxWaitMs) {
            if (record.state === 'DISCARDED' || record.state === 'COMPLETED') {
                return { record, attempts, exact: false, lastArtifact };
            }
            attempts += 1;
            const artifact = await this.fetcher.fetchByTransitId(record.transitId);
            lastArtifact = artifact;
            const exact = artifact.state === 'exact-match' && artifact.header.trsId === record.transitId;
            const change = this.stateMachine.markPcd(record, exact, persistableArtifact(artifact));
            if (this.persister) {
                const saved = await this.persister.save(change.record);
                record = saved;
            }
            this.logger.info({
                component: 'pcd-readiness',
                stage: 'pcd-attempt',
                sensorId: record.sensorId,
                transitId: record.transitId,
                state: change.record.state,
                outcome: artifact.state,
                durationMs: artifact.durationMs,
                details: { attempt: attempts, httpStatus: artifact.httpStatus, contentLength: artifact.contentLength },
            });
            if (exact) return { record, attempts, exact: true, lastArtifact };
            if (attempts >= this.maxAttempts || Date.now() - startedAt >= this.maxWaitMs) break;
            await wait(delayMs);
            delayMs = Math.min(this.maxDelayMs, Math.max(delayMs * 2, delayMs));
        }

        const failed = this.stateMachine.markPcdFailed(record);
        if (this.persister && failed.changed) record = await this.persister.save(failed.record);
        this.logger.info({
            component: 'pcd-readiness',
            stage: 'pcd-failed',
            sensorId: record.sensorId,
            transitId: record.transitId,
            state: record.state,
            outcome: 'retry-deadline-exceeded',
            details: { attempts, maxAttempts: this.maxAttempts, maxWaitMs: this.maxWaitMs },
        });
        return { record, attempts, exact: false, lastArtifact };
    }
}
