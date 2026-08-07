export interface LogEntry {
    timestamp: string;
    component: string;
    stage: string;
    sensorId?: string;
    transitId?: string;
    state?: string;
    outcome?: string;
    durationMs?: number;
    details?: Record<string, unknown>;
}

export class StructuredLogger {
    constructor(private readonly sink: (line: string) => void = console.log) {}

    info(entry: Omit<LogEntry, 'timestamp'>): void {
        this.sink(JSON.stringify({ timestamp: new Date().toISOString(), ...entry }));
    }
}
