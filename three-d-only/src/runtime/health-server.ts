import http from 'http';

export interface HealthProvider {
    health(): Record<string, unknown>;
}

export class HealthServer {
    private server: http.Server | undefined;

    constructor(private readonly provider: HealthProvider) {}

    async start(port: number, host: string = '127.0.0.1'): Promise<void> {
        if (this.server) return;
        this.server = http.createServer((request, response) => {
            if (request.url !== '/health/live' && request.url !== '/health/ready' && request.url !== '/health') {
                response.statusCode = 404;
                response.end('not found');
                return;
            }
            const health = this.provider.health();
            const ready = health.mongo && (health.mongo as { state?: string }).state === 'ready';
            response.statusCode = request.url === '/health/live' || ready ? 200 : 503;
            response.setHeader('content-type', 'application/json');
            response.end(JSON.stringify({ ok: response.statusCode === 200, ...health }));
        });
        const server = this.server;
        if (!server) throw new Error('Health server failed to initialize');
        await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(port, host, () => resolve());
        });
    }

    port(): number | undefined {
        if (!this.server) return undefined;
        const address = this.server.address();
        return address && typeof address === 'object' ? address.port : undefined;
    }

    async stop(): Promise<void> {
        if (!this.server) return;
        const server = this.server;
        this.server = undefined;
        await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
}
