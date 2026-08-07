import axios from "axios";
import { parsePCDHeader, PCDHeaderMetadata } from "../common/pcd-header";

export type PCDHttpState = 'exact-match' | 'mismatch' | 'missing' | 'invalid' | 'error';

export interface PCDHttpResult {
    state: PCDHttpState,
    requestedTransitId: string,
    httpStatus?: number,
    contentType?: string,
    responseFilename?: string,
    header: PCDHeaderMetadata,
    body?: Buffer,
    durationMs: number,
    error?: string,
}

const getHeaderText = (body: Buffer) => {
    const text = body.toString('utf8', 0, Math.min(body.length, 32768));
    const dataIndex = text.search(/\r?\nDATA\s+/i);
    return dataIndex >= 0 ? text.substring(0, dataIndex) : text;
};

const parseResponseFilename = (value: any): string | undefined => {
    const text = Array.isArray(value) ? value[0] : value;
    if (!text) return undefined;
    const match = String(text).match(/filename\s*=\s*["']?([^"';]+)["']?/i);
    return match ? match[1] : undefined;
};

const parseCookies = (value: any): string => {
    const cookies: string[] = Array.isArray(value) ? value : (value ? [value] : []);
    return cookies
        .map((cookie) => String(cookie).split(';')[0])
        .filter(Boolean)
        .join('; ');
};

const pcdHttpUser = () => process.env.PCD_HTTP_USER || process.env.THREE_D_PCD_USER || '';
const pcdHttpPassword = () => process.env.PCD_HTTP_PASSWORD || process.env.THREE_D_PCD_PASSWORD || '';
const pcdHttpTimeoutMs = () => Number(process.env.PCD_HTTP_TIMEOUT_MS || 10000);

const login = async (baseUrl: string): Promise<string> => {
    const loginUrl = new URL('/login.php', baseUrl).toString();
    const form = new URLSearchParams({
        action: 'check',
        user_name: pcdHttpUser(),
        password: pcdHttpPassword(),
    }).toString();
    const response = await axios.post(loginUrl, form, {
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        timeout: pcdHttpTimeoutMs(),
        maxRedirects: 0,
        validateStatus: (status) => status >= 200 && status < 400,
    });
    const cookie = parseCookies(response.headers && response.headers['set-cookie']);
    if (!cookie) throw new Error(`PCD login did not return a session cookie (HTTP ${response.status})`);
    return cookie;
};

const fetchOnce = async (url: string, cookie = '') => axios.get(url, {
    responseType: 'arraybuffer',
    timeout: pcdHttpTimeoutMs(),
    maxRedirects: 0,
    headers: cookie ? { Cookie: cookie } : undefined,
    validateStatus: () => true,
});

const classifyResponse = (
    response: any,
    requestedTransitId: string,
    startedAt: number,
): PCDHttpResult => {
    const body = Buffer.from(response.data || []);
    const contentType = response.headers && response.headers['content-type'];
    const responseFilename = parseResponseFilename(response.headers && response.headers['content-disposition']);
    const headerText = getHeaderText(body);
    const header = parsePCDHeader(headerText.split(/\r?\n/));
    const bodyText = body.toString('utf8', 0, Math.min(body.length, 512));
    const looksLikeLoginOrMissing = /login\.php|file is unavailable|transit id not found/i.test(bodyText);
    const hasPcdBody = Boolean(
        body.length
        && header.transitId
        && !looksLikeLoginOrMissing
        && (!contentType || /octet-stream|pcd/i.test(String(contentType)))
    );

    // This Sensor can return a complete PCD body with HTTP 302. PCD identity
    // is determined by the embedded header, not by the transport status.
    if (hasPcdBody) {
        const state: PCDHttpState = header.transitId === requestedTransitId
            ? 'exact-match'
            : 'mismatch';
        return {
            state,
            requestedTransitId,
            httpStatus: response.status,
            contentType,
            responseFilename,
            header,
            body,
            durationMs: Date.now() - startedAt,
        };
    }

    if (!response.status || response.status < 200 || response.status >= 300 || looksLikeLoginOrMissing) {
        return {
            state: 'missing',
            requestedTransitId,
            httpStatus: response.status,
            contentType,
            responseFilename,
            header,
            durationMs: Date.now() - startedAt,
        };
    }

    return {
        state: 'invalid',
        requestedTransitId,
        httpStatus: response.status,
        contentType,
        responseFilename,
        header,
        durationMs: Date.now() - startedAt,
    };
};

const fetchExactPCD = async (baseUrl: string, transitId: string): Promise<PCDHttpResult> => {
    const startedAt = Date.now();
    const requestedTransitId = String(transitId);
    const url = `${baseUrl}${baseUrl.indexOf('?') >= 0 ? '&' : '?'}id=${encodeURIComponent(requestedTransitId)}`;
    let cookie = '';

    try {
        let response = await fetchOnce(url);
        let result = classifyResponse(response, requestedTransitId, startedAt);

        // A valid PCD body is usable even when its HTTP status is 302. Only
        // authenticate when the response is not already a PCD artifact.
        if (result.state === 'exact-match' || result.state === 'mismatch') {
            return result;
        }

        if ([301, 302, 303, 401].indexOf(response.status) >= 0) {
            if (!pcdHttpUser() || !pcdHttpPassword()) {
                throw new Error(`PCD endpoint requires authentication (HTTP ${response.status})`);
            }
            cookie = await login(baseUrl);
            response = await fetchOnce(url, cookie);
            result = classifyResponse(response, requestedTransitId, startedAt);
        }
        return result;
    } catch (error) {
        return {
            state: 'error',
            requestedTransitId,
            header: {},
            durationMs: Date.now() - startedAt,
            error: error instanceof Error ? error.message : String(error),
        };
    }
};

export const PCDHttpService = { fetchExactPCD };
