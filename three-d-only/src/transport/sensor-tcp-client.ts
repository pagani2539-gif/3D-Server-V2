import net from 'net';
import { SensorEvent } from '../domain/types';
import { StructuredLogger } from '../observability/structured-logger';
import { XmlFrameBuffer } from './xml-frame-parser';

export interface SensorTcpConfig {
    host: string;
    port: number;
    reconnectInitialMs?: number;
    reconnectMaxMs?: number;
    keepAliveMs?: number;
}

export class SensorTcpClient {
    private socket: net.Socket | undefined;
    private reconnectTimer: NodeJS.Timeout | undefined;
    private running = false;
    private reconnectDelayMs: number;
    private connecting = false;
    private readonly frameBuffer = new XmlFrameBuffer();

    constructor(
        private readonly config: SensorTcpConfig,
        private readonly onEvents: (events: SensorEvent[]) => void,
        private readonly logger: StructuredLogger = new StructuredLogger(),
    ) {
        this.reconnectDelayMs = config.reconnectInitialMs || 1000;
    }

    start(): void {
        if (this.running) return;
        this.running = true;
        this.connect();
    }

    stop(): void {
        this.running = false;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = undefined;
        if (this.socket) this.socket.destroy();
        this.socket = undefined;
        this.connecting = false;
    }

    private connect(): void {
        if (!this.running || this.connecting) return;
        this.connecting = true;
        const socket = net.createConnection({ host: this.config.host, port: this.config.port });
        this.socket = socket;
        socket.setKeepAlive(true, this.config.keepAliveMs || 5000);
        socket.once('connect', () => {
            this.connecting = false;
            this.reconnectDelayMs = this.config.reconnectInitialMs || 1000;
            this.logger.info({ component: 'sensor-tcp-client', stage: 'connected', details: { host: this.config.host, port: this.config.port } });
        });
        socket.on('data', (chunk: Buffer) => {
            try {
                const events = this.frameBuffer.push(chunk);
                if (events.length) this.onEvents(events);
            } catch (error) {
                this.logger.info({
                    component: 'sensor-tcp-client',
                    stage: 'frame-parse-error',
                    outcome: 'error',
                    details: { error: error instanceof Error ? error.message : String(error) },
                });
            }
        });
        socket.once('error', (error: Error) => {
            this.connecting = false;
            this.logger.info({
                component: 'sensor-tcp-client',
                stage: 'socket-error',
                outcome: 'error',
                details: { error: error.message },
            });
        });
        socket.once('close', () => {
            this.connecting = false;
            if (this.socket === socket) this.socket = undefined;
            this.logger.info({ component: 'sensor-tcp-client', stage: 'closed', outcome: this.running ? 'reconnect-pending' : 'stopped' });
            this.scheduleReconnect();
        });
    }

    private scheduleReconnect(): void {
        if (!this.running || this.reconnectTimer) return;
        const delay = this.reconnectDelayMs;
        const maximum = this.config.reconnectMaxMs || 30000;
        this.reconnectDelayMs = Math.min(maximum, Math.max(delay * 2, delay));
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = undefined;
            this.connect();
        }, delay);
        this.reconnectTimer.unref();
    }
}
