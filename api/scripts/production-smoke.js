const assert = require('assert');
const http = require('http');
const https = require('https');
const path = require('path');
const io = require('socket.io-client');

const repositoryRoot = path.resolve(__dirname, '..', '..');
require('dotenv').config({ path: path.join(repositoryRoot, '.env') });

const apiUrl = new URL(process.env.SMOKE_API_URL || 'http://127.0.0.1:3210');
const webUrl = new URL(process.env.SMOKE_WEB_URL || 'http://127.0.0.1:3220');
const username = String(process.env.SMOKE_USERNAME || '').trim();
const password = String(process.env.SMOKE_PASSWORD || '');

const request = (base, requestPath, options = {}) => new Promise((resolve, reject) => {
    const target = new URL(requestPath, base);
    const body = options.body === undefined ? '' : JSON.stringify(options.body);
    const headers = { ...(options.headers || {}) };
    if (body) {
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(body);
    }
    const transport = target.protocol === 'https:' ? https : http;
    const req = transport.request(target, {
        method: options.method || 'GET', headers, timeout: 10000,
    }, (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
            let parsed = data;
            try { parsed = data ? JSON.parse(data) : null; } catch (_error) { /* keep text */ }
            resolve({ status: res.statusCode, body: parsed });
        });
    });
    req.on('timeout', () => req.destroy(new Error(`Timeout: ${target.href}`)));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
});

const checkSocket = (token) => new Promise((resolve, reject) => {
    const socket = io(apiUrl.origin, { reconnection: false, timeout: 10000, query: { token } });
    const timer = setTimeout(() => {
        socket.close();
        reject(new Error('Authenticated Socket.IO connection timed out'));
    }, 12000);
    socket.once('connect', () => {
        clearTimeout(timer);
        socket.close();
        resolve(true);
    });
    socket.once('connect_error', (error) => {
        clearTimeout(timer);
        socket.close();
        reject(error || new Error('Authenticated Socket.IO connection failed'));
    });
});

async function main() {
    assert.ok(username && password, 'SMOKE_USERNAME and SMOKE_PASSWORD are required');
    const checks = {};

    const apiRoot = await request(apiUrl, '/');
    assert.strictEqual(apiRoot.status, 200, 'API root is unavailable');
    checks.api = 'healthy';

    const webRoot = await request(webUrl, '/');
    assert.strictEqual(webRoot.status, 200, 'Web root is unavailable');
    checks.web = 'healthy';

    const login = await request(apiUrl, '/auth/signIn', { method: 'POST', body: { username, password } });
    assert.strictEqual(login.status, 200, 'Production smoke login failed');
    const token = String(login.body && login.body.data && login.body.data.token || '');
    assert.ok(token, 'Production smoke login returned no token');
    const headers = { Authorization: `Bearer ${token}` };
    checks.authentication = 'healthy';

    await checkSocket(token);
    checks.socket = 'healthy';

    const healthResponse = await request(apiUrl, '/system/health', { headers });
    assert.strictEqual(healthResponse.status, 200, 'Authenticated health endpoint failed');
    const health = healthResponse.body && healthResponse.body.data;
    assert.ok(health && health.services, 'Health response contract is invalid');
    for (const requiredService of ['database', 'sensor', 'ocr']) {
        assert.strictEqual(health.services[requiredService].status, 'healthy', `${requiredService} is not healthy`);
    }
    checks.health = health.overall;
    checks.services = Object.keys(health.services).reduce((result, key) => {
        result[key] = health.services[key].status;
        return result;
    }, {});

    const station = await request(apiUrl, '/station-config', { headers });
    assert.strictEqual(station.status, 200, 'Station configuration endpoint failed');
    assert.ok(station.body && station.body.data && station.body.data.code && station.body.data.name, 'Station identity is incomplete');
    checks.station = 'configured';

    const operations = await request(apiUrl, '/operations/overview?limit=5', { headers });
    assert.strictEqual(operations.status, 200, 'Operations endpoint failed');
    checks.operations = 'healthy';

    console.log(JSON.stringify({
        contractVersion: 'production-smoke.v1',
        checkedAt: new Date().toISOString(),
        apiUrl: apiUrl.origin,
        webUrl: webUrl.origin,
        checks,
    }, null, 2));
}

main().catch(error => {
    console.error(JSON.stringify({
        contractVersion: 'production-smoke.v1',
        checkedAt: new Date().toISOString(),
        ready: false,
        error: error.message,
    }, null, 2));
    process.exitCode = 1;
});
