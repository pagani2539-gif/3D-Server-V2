import { SensorEvent, StateChange } from '../domain/types';
import { TransitStateMachine } from '../domain/transit-state-machine';
import { StructuredLogger } from '../observability/structured-logger';
import { parseSensorFrame } from '../transport/xml-frame-parser';

export class ThreeDOrchestrator {
    constructor(
        private readonly stateMachine: TransitStateMachine = new TransitStateMachine(),
        private readonly logger: StructuredLogger = new StructuredLogger(),
    ) {}

    ingestXml(rawXml: string, receivedAt?: string): StateChange[] {
        return parseSensorFrame(rawXml, receivedAt).flatMap((event) => {
            const change = this.apply(event);
            return change ? [change] : [];
        });
    }

    apply(event: SensorEvent): StateChange | undefined {
        const startedAt = Date.now();
        const change = this.stateMachine.apply(event);
        if (change) {
            this.logger.info({
                component: 'three-d-orchestrator',
                stage: 'state-transition',
                sensorId: event.sensorId,
                transitId: event.attributes.id,
                state: change.record.state,
                outcome: change.reason,
                durationMs: Date.now() - startedAt,
            });
        }
        return change;
    }

    getState(sensorId: string, transitId: string) {
        return this.stateMachine.get(sensorId, transitId);
    }
}
