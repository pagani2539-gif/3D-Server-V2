export type SensorEventType =
    | 'heartbeat'
    | 'sensor_status'
    | 'traffic_status'
    | 'transit_begin'
    | 'transit_end'
    | 'transit_discard'
    | 'unknown';

export type TransitState =
    | 'RECEIVED_BEGIN'
    | 'WAITING_END'
    | 'END_RECEIVED'
    | 'WAITING_PCD'
    | 'PCD_VERIFIED'
    | 'PROCESSING'
    | 'COMPLETED'
    | 'DISCARDED'
    | 'PCD_FAILED'
    | 'PROCESSING_FAILED';

export interface SensorEvent {
    sensorId: string;
    type: SensorEventType;
    attributes: Record<string, string>;
    receivedAt: string;
    rawXml: string;
}

export interface PcdHeader {
    trsId?: string;
    pcdName?: string;
    fields?: string[];
}

export interface PcdStorageRef {
    key: string;
    bytes: number;
    sha256: string;
}

export interface PcdProcessingSummary {
    pointCount: number;
    fields: string[];
    warnings: string[];
}

export type PcdArtifactState = 'exact-match' | 'mismatch' | 'missing' | 'invalid' | 'error';

export interface PcdArtifactResult {
    requestedTransitId: string;
    httpStatus?: number;
    contentType?: string;
    contentLength: number;
    responseFilename?: string;
    sha256?: string;
    header: PcdHeader;
    state: PcdArtifactState;
    receivedAt: string;
    durationMs: number;
    error?: string;
    // Runtime-only payload. It must be removed before persisting the transit record.
    body?: Uint8Array;
}

export interface TransitRecord {
    key: string;
    sensorId: string;
    transitId: string;
    lane?: string;
    state: TransitState;
    begin?: SensorEvent;
    end?: SensorEvent;
    discard?: SensorEvent;
    pcd?: PcdArtifactResult;
    pcdStorage?: PcdStorageRef;
    pcdProcessing?: PcdProcessingSummary;
    createdAt: string;
    updatedAt: string;
    version?: number;
}

export interface StateChange {
    record: TransitRecord;
    changed: boolean;
    reason: string;
}
