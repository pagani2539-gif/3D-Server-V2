import { CanaryMetrics } from './canary-gate';
import { ShadowComparator, ShadowComparison, ShadowSnapshot } from './shadow-comparator';

export class ShadowReport {
    private readonly comparator = new ShadowComparator();
    private readonly comparisons: ShadowComparison[] = [];
    private readonly completedKeys = new Set<string>();
    private duplicateCompleted = 0;

    add(legacy: ShadowSnapshot | undefined, candidate: ShadowSnapshot | undefined): ShadowComparison {
        const comparison = this.comparator.compare(legacy, candidate);
        this.comparisons.push(comparison);
        if (candidate && candidate.state === 'COMPLETED') {
            const key = `${candidate.sensorId}:${candidate.transitId}`;
            if (this.completedKeys.has(key)) this.duplicateCompleted += 1;
            this.completedKeys.add(key);
        }
        return comparison;
    }

    metrics(): CanaryMetrics {
        const candidates = this.comparisons.filter((comparison) => comparison.outcome !== 'legacy-only');
        const candidateKeys = new Set(candidates.map((comparison) => comparison.key));
        const mismatches = this.comparisons.filter((comparison) => comparison.outcome === 'field-mismatch').length;
        return {
            samples: candidateKeys.size,
            exactPcd: 0,
            pcdFailed: 0,
            processingFailed: 0,
            duplicateCompleted: this.duplicateCompleted,
            shadowMismatches: mismatches,
        };
    }

    summary(): { comparisons: ShadowComparison[]; metrics: CanaryMetrics } {
        return { comparisons: this.comparisons.slice(), metrics: this.metrics() };
    }
}
