import { createHash } from 'crypto';
import { PcdArtifactResult, PcdHeader } from '../domain/types';

export interface PcdHttpConfig {
    baseUrl: string;
    username: string;
    password: string;
    timeoutMs?: number;
}

const headerValue = (text: string, name: string): string | undefined => {
    const match = text.match(new RegExp(`${name}\\s*[:=]\\s*([^\\]\\s]+)`, 'i'));
    return match ? match[1] : undefined;
};

export const parsePcdHeader = (body: Uint8Array): PcdHeader => {
    const text = Buffer.from(body).toString('utf8', 0, Math.min(body.byteLength, 32768));
    const headerText = text.split(/\r?\n\s*DATA\b/i)[0];
    const fields = headerText.split(/\r?\n/).filter((line) => line.trim().startsWith('#'));
    return {
        trsId: headerValue(headerText, 'trs_id'),
        pcdName: headerValue(headerText, 'pcd_name'),
        fields,
    };
};

const contentDispositionFilename = (value: string | null): string | undefined => {
    if (!value) return undefined;
    const match = value.match(/filename\s*=\s*["']?([^"';]+)["']?/i);
    return match ? match[1] : undefined;
};

export class PcdHttpAdapter {
    private cookie = '';
    private readonly timeoutMs: number;

    constructor(private readonly config: PcdHttpConfig) {
        this.timeoutMs = config.timeoutMs || 5000;
    }

    private async request(url: string, init: RequestInit = {}): Promise<Response> {
        const headers = new Headers(init.headers);
        if (this.cookie) headers.set('cookie', this.cookie);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            const response = await fetch(url, { ...init, headers, signal: controller.signal, redirect: 'manual' });
            const cookieHeaders = response.headers as Headers & { getSetCookie?: () => string[] };
            const values = typeof cookieHeaders.getSetCookie === 'function'
                ? cookieHeaders.getSetCookie()
                : [response.headers.get('set-cookie') || ''];
            const cookie = values.map((value) => value.match(/PHPSESSID=[^;]+/i)).map((match) => match && match[0]).find(Boolean);
            if (cookie) this.cookie = cookie;
            return response;
        } finally {
            clearTimeout(timeout);
        }
    }

    private async login(): Promise<void> {
        const body = new URLSearchParams({ action: 'check', user_name: this.config.username, password: this.config.password });
        const loginUrl = new URL('/login.php', this.config.baseUrl).toString();
        const response = await this.request(loginUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body,
        });
        if (response.status < 300 || response.status >= 400 || !this.cookie) {
            throw new Error(`PCD login failed with HTTP ${response.status}`);
        }
    }

    private classifyResponse(
        response: Response,
        body: Uint8Array,
        transitId: string,
        receivedAt: string,
        startedAt: number,
    ): PcdArtifactResult {
        const contentType = response.headers.get('content-type') || undefined;
        const responseFilename = contentDispositionFilename(response.headers.get('content-disposition'));
        const text = Buffer.from(body).toString('utf8', 0, Math.min(body.byteLength, 32768));
        const header = parsePcdHeader(body);
        const looksLikePcd = Boolean(header.trsId)
            && /(?:^|\r?\n)DATA\s+ascii\b/i.test(text)
            && !/login\.php|file is unavailable|transit id not found/i.test(text.slice(0, 512));

        if (looksLikePcd) {
            const sha256 = createHash('sha256').update(body).digest('hex');
            return {
                requestedTransitId: transitId,
                httpStatus: response.status,
                contentType,
                contentLength: body.byteLength,
                responseFilename,
                sha256,
                header,
                state: header.trsId === transitId ? 'exact-match' : 'mismatch',
                receivedAt,
                durationMs: Date.now() - startedAt,
                body,
            };
        }

        if (!response.ok || /login\.php|file is unavailable|transit id not found/i.test(text)) {
            return {
                requestedTransitId: transitId,
                httpStatus: response.status,
                contentType,
                contentLength: body.byteLength,
                responseFilename,
                header: {},
                state: 'missing',
                receivedAt,
                durationMs: Date.now() - startedAt,
                body,
            };
        }

        if (contentType && !/octet-stream|pcd/i.test(contentType)) {
            return {
                requestedTransitId: transitId,
                httpStatus: response.status,
                contentType,
                contentLength: body.byteLength,
                responseFilename,
                header: {},
                state: 'invalid',
                receivedAt,
                durationMs: Date.now() - startedAt,
                body,
            };
        }

        return {
            requestedTransitId: transitId,
            httpStatus: response.status,
            contentType,
            contentLength: body.byteLength,
            responseFilename,
            header,
            state: 'invalid',
            receivedAt,
            durationMs: Date.now() - startedAt,
            body,
        };
    }

    async fetchByTransitId(transitId: string): Promise<PcdArtifactResult> {
        const startedAt = Date.now();
        const receivedAt = new Date().toISOString();
        const url = `${this.config.baseUrl}?id=${encodeURIComponent(transitId)}`;
        try {
            let response = await this.request(url);
            let body = new Uint8Array(await response.arrayBuffer());
            let artifact = this.classifyResponse(response, body, transitId, receivedAt, startedAt);

            // The observed Sensor endpoint can return a valid PCD body with a
            // 302 status. Read and validate the body before treating the
            // status as an authentication redirect.
            if (artifact.state === 'exact-match' || artifact.state === 'mismatch') {
                return artifact;
            }

            if (response.status === 301 || response.status === 302 || response.status === 303 || response.status === 401) {
                await this.login();
                response = await this.request(url);
                body = new Uint8Array(await response.arrayBuffer());
                artifact = this.classifyResponse(response, body, transitId, receivedAt, startedAt);
            }
            return artifact;
        } catch (error) {
            return {
                requestedTransitId: transitId,
                contentLength: 0,
                header: {},
                state: 'error',
                receivedAt,
                durationMs: Date.now() - startedAt,
                error: error instanceof Error ? error.message : String(error),
            };
        }
    }
}
