import { TransitRecord } from '../domain/types';

export interface ShadowSnapshot {
    source: 'legacy' | 'candidate';
    sensorId: string;
    transitId: string;
    state: string;
    lane?: string;
    height?: number;
    width?: number;
    length?: number;
    pcdTransitId?: string;
    pcdStorageKey?: string;
}

export type ShadowOutcome = 'match' | 'candidate-only' | 'legacy-only' | 'field-mismatch';

export interface ShadowComparison {
    key: string;
    outcome: ShadowOutcome;
    differences: string[];
}

const keyOf = (snapshot: ShadowSnapshot): string => `${snapshot.sensorId}:${snapshot.transitId}`;

export const snapshotFromRecord = (source: ShadowSnapshot['source'], record: TransitRecord): ShadowSnapshot => ({
    source,
    sensorId: record.sensorId,
    transitId: record.transitId,
    state: record.state,
    lane: record.end && record.end.attributes.lane,
    pcdTransitId: record.pcd && record.pcd.header.trsId,
    pcdStorageKey: record.pcdStorage && record.pcdStorage.key,
});

export class ShadowComparator {
    compare(legacy: ShadowSnapshot | undefined, candidate: ShadowSnapshot | undefined): ShadowComparison {
        const source = candidate || legacy;
        if (!source) throw new Error('Cannot compare empty shadow snapshots');
        const key = keyOf(source);
        if (!legacy) return { key, outcome: 'candidate-only', differences: ['legacy-missing'] };
        if (!candidate) return { key, outcome: 'legacy-only', differences: ['candidate-missing'] };
        const differences: string[] = [];
        if (legacy.state !== candidate.state) differences.push('state');
        if (legacy.lane !== candidate.lane) differences.push('lane');
        if (legacy.pcdTransitId !== candidate.pcdTransitId) differences.push('pcdTransitId');
        if (legacy.pcdStorageKey !== candidate.pcdStorageKey) differences.push('pcdStorageKey');
        return { key, outcome: differences.length ? 'field-mismatch' : 'match', differences };
    }
}
