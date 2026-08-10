const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const mongoose = require('mongoose');
const io = require('socket.io-client');

const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:3210';
const startDate = process.env.START_DATE || '30-07-2026 00:00';
const stopDate = process.env.STOP_DATE || '30-07-2026 23:59';
const repositoryRoot = path.resolve(__dirname, '..', '..');
require('dotenv').config({ path: path.join(repositoryRoot, '.env') });
let authToken = String(process.env.COMPAT_AUTH_TOKEN || '').replace(/^Bearer\s+/i, '').trim();

const requestJson = (method, requestPath, body, authenticated = true) => new Promise((resolve, reject) => {
    const url = new URL(requestPath, baseUrl);
    const payload = body === undefined ? '' : JSON.stringify(body);
    const headers = body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) };
    if (authenticated && authToken) headers.Authorization = `Bearer ${authToken}`;
    const request = http.request({
        hostname: url.hostname,
        port: Number(url.port || 80),
        path: `${url.pathname}${url.search}`,
        method,
        headers,
        timeout: 30000,
    }, (response) => {
        let data = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => { data += chunk; });
        response.on('end', () => {
            let parsed = null;
            try { parsed = data ? JSON.parse(data) : null; } catch (_error) { parsed = data; }
            resolve({ status: response.statusCode, body: parsed });
        });
    });
    request.on('timeout', () => request.destroy(new Error(`timeout ${method} ${requestPath}`)));
    request.on('error', reject);
    if (payload) request.write(payload);
    request.end();
});

async function authenticate() {
    if (authToken) return authToken;
    const username = process.env.COMPAT_USERNAME || process.env.DEV_ADMIN_USERNAME;
    const password = process.env.COMPAT_PASSWORD || process.env.DEV_ADMIN_PASSWORD;
    assert.ok(username && password, 'set COMPAT_AUTH_TOKEN or COMPAT_USERNAME/COMPAT_PASSWORD for authenticated compatibility checks');
    const response = await requestJson('POST', '/auth/signIn', { username, password }, false);
    assert.strictEqual(response.status, 200, 'compatibility login failed');
    authToken = String(response.body && response.body.data && response.body.data.token || '').trim();
    assert.ok(authToken, 'compatibility login returned no token');
    return authToken;
}

const assertResponseTemplate = (response) => {
    assert.strictEqual(response.status, 200);
    assert.ok(response.body && typeof response.body === 'object');
    assert.ok(Object.prototype.hasOwnProperty.call(response.body, 'data'));
    return response.body.data;
};

async function checkHttpContracts() {
    const query = { startDate, stopDate };
    const overview = assertResponseTemplate(await requestJson('POST', '/api/vehicle/getOverviewDashboardSummary', query));
    assert.ok(overview.contractVersion);
    assert.ok(overview.kpis && overview.traffic && overview.quality);

    const summary = assertResponseTemplate(await requestJson('POST', '/report-3d/summary', query));
    assert.ok(Number.isFinite(Number(summary.total)));
    assert.ok(summary.lpr && summary.transaction && Array.isArray(summary.lanes));
    assert.strictEqual(Number(summary.total), summary.lanes.reduce((sum, item) => sum + Number(item.count || 0), 0));

    const search = assertResponseTemplate(await requestJson('POST', '/report-3d/transactions/search', { ...query, page: 1, pageSize: 50 }));
    assert.ok(Array.isArray(search.items));
    assert.strictEqual(Number(search.items.length), Math.min(50, Number(search.total)));

    const measurement = assertResponseTemplate(await requestJson('POST', '/report-3d/measurement-statistics', { ...query, groupBy: 'day' }));
    assert.deepStrictEqual(measurement.units, { length: 'm', width: 'm', height: 'm', speed: 'km/h' });
    assert.strictEqual(Number(measurement.total), Number(measurement.complete) + Number(measurement.issues.zero) + Number(measurement.issues.missing) + Number(measurement.issues.invalid));

    return {
        overview: { contractVersion: overview.contractVersion, total: overview.kpis.totalRecords },
        summary: { total: summary.total, keys: Object.keys(summary).sort() },
        search: { total: search.total, page: search.page, pageSize: search.pageSize },
        measurement: { total: measurement.total, complete: measurement.complete, units: measurement.units },
    };
}

async function checkPcdContract() {
    const { Transaction3DModel } = require('../dist/model/transaction-3d.model');
    const { parsePCDHeader } = require('../dist/common/pcd-header');
    const fixturePath = path.join(repositoryRoot, 'api', 'src', 'asset', 'pcd', '69848.pcd');
    const header = parsePCDHeader(fs.readFileSync(fixturePath, 'utf8').split(/\r?\n/));
    assert.ok(header && typeof header === 'object');

    const document = await Transaction3DModel.findOne({ pathPCD: { $exists: true, $nin: ['', null] } }).sort({ timestamp: -1 }).lean().exec();
    assert.ok(document && document._id, 'no stored PCD transaction is available for the live response check');
    const response = await requestJson('GET', `/sensor-3d/pcd?id=${encodeURIComponent(String(document._id))}`);
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(Object.keys(response.body).sort(), ['data', 'header']);
    assert.ok(Array.isArray(response.body.data) && response.body.data.length > 0);
    assert.ok(response.body.data.every((point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)));
    return { fixture: path.relative(repositoryRoot, fixturePath), parsedHeader: header, transactionId: String(document._id), pointCount: response.body.data.length };
}

function checkSocketContract() {
    return new Promise((resolve, reject) => {
        const expectedEvents = ['data', 'graph', 'station', 'summary-type'];
        const observed = new Set();
        let finished = false;
        const socket = io(baseUrl, { reconnection: false, timeout: 5000, query: { token: authToken } });
        const finish = (error) => {
            if (finished) return;
            finished = true;
            socket.close();
            if (error) return reject(error);
            try {
                assert.ok(observed.size >= 3, `expected at least three initial Socket.IO events, got ${Array.from(observed)}`);
                resolve({ expectedEvents, observed: Array.from(observed).sort() });
            } catch (assertionError) { reject(assertionError); }
        };
        socket.on('connect_error', finish);
        expectedEvents.forEach((eventName) => socket.on(eventName, () => observed.add(eventName)));
        setTimeout(() => finish(), 5000);
    });
}

async function main() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/3d');
    try {
        await authenticate();
        const [httpContracts, pcd, socket] = await Promise.all([checkHttpContracts(), checkPcdContract(), checkSocketContract()]);
        console.log(JSON.stringify({
            baseUrl,
            range: { startDate, stopDate },
            httpContracts,
            pcd,
            outboundBusinessIntegrations: [],
            socket,
        }, null, 2));
    } finally {
        await mongoose.disconnect();
    }
}

main().catch((error) => {
    console.error(`COMPATIBILITY_HARNESS_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
});
