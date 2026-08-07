export interface CanaryMetrics {
    samples: number;
    exactPcd: number;
    pcdFailed: number;
    processingFailed: number;
    duplicateCompleted: number;
    shadowMismatches: number;
}

export interface CanaryCriteria {
    minSamples: number;
    maxPcdFailureRate: number;
    maxProcessingFailureRate: number;
    maxShadowMismatchRate: number;
    maxDuplicateCompleted: number;
}

export interface CanaryDecision {
    pass: boolean;
    reasons: string[];
    rates: {
        pcdFailure: number;
        processingFailure: number;
        shadowMismatch: number;
    };
}

export const evaluateCanary = (metrics: CanaryMetrics, criteria: CanaryCriteria): CanaryDecision => {
    const divisor = Math.max(metrics.samples, 1);
    const rates = {
        pcdFailure: metrics.pcdFailed / divisor,
        processingFailure: metrics.processingFailed / divisor,
        shadowMismatch: metrics.shadowMismatches / divisor,
    };
    const reasons: string[] = [];
    if (metrics.samples < criteria.minSamples) reasons.push('insufficient-samples');
    if (rates.pcdFailure > criteria.maxPcdFailureRate) reasons.push('pcd-failure-rate-too-high');
    if (rates.processingFailure > criteria.maxProcessingFailureRate) reasons.push('processing-failure-rate-too-high');
    if (rates.shadowMismatch > criteria.maxShadowMismatchRate) reasons.push('shadow-mismatch-rate-too-high');
    if (metrics.duplicateCompleted > criteria.maxDuplicateCompleted) reasons.push('duplicate-completed-detected');
    return { pass: reasons.length === 0, reasons, rates };
};
