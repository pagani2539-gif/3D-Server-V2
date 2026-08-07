import { SensorEvent, StateChange } from '../domain/types';
import { TransitStateMachine, transitKey } from '../domain/transit-state-machine';
import { TransitRepository } from '../persistence/transit-repository';

export class TransitLifecycleService {
    constructor(private readonly repository: TransitRepository) {}

    async apply(event: SensorEvent): Promise<StateChange | undefined> {
        if (!event.type.startsWith('transit_') || !event.attributes.id) return undefined;
        const key = transitKey(event.sensorId, event.attributes.id);
        const existing = await this.repository.get(key);
        const machine = new TransitStateMachine();
        if (existing) machine.restore(existing);
        const change = machine.apply(event);
        if (!change) return undefined;
        const saved = await this.repository.save(change.record, existing ? existing.version || 0 : undefined);
        return { ...change, record: saved };
    }
}
