import http from 'http';
import { TransitRepository } from '../persistence/transit-repository';

export class ThreeDApiServer {
    private server: http.Server | undefined;

    constructor(private readonly repository: TransitRepository) {}

    async start(port: number, host: string = '127.0.0.1'): Promise<void> {
        if (this.server) return;
        this.server = http.createServer(async (request, response) => {
            const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
            const match = url.pathname.match(/^\/3d\/transits\/([^/]+)\/([^/]+)$/);
            if (request.method !== 'GET' || !match) {
                response.statusCode = 404;
                response.end('not found');
                return;
            }
            try {
                const sensorId = decodeURIComponent(match[1]);
                const transitId = decodeURIComponent(match[2]);
                const record = await this.repository.get(`${sensorId}:${transitId}`);
                if (!record) {
                    response.statusCode = 404;
                    response.end(JSON.stringify({ error: 'transit-not-found' }));
                    return;
                }
                response.statusCode = 200;
                response.setHeader('content-type', 'application/json');
                response.end(JSON.stringify(record));
            } catch (error) {
                response.statusCode = 500;
                response.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
            }
        });
        const server = this.server;
        if (!server) throw new Error('3D API server failed to initialize');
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
