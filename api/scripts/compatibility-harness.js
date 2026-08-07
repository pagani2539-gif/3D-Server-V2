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

const requestJson = (method, requestPath, body) => new Promise((resolve, reject) => {
    const url = new URL(requestPath, baseUrl);
    const payload = body === undefined ? '' : JSON.stringify(body);
    const request = http.request({
        hostname: url.hostname,
        port: Number(url.port || 80),
        path: `${url.pathname}${url.search}`,
        method,
        headers: body === undefined ? {} : {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
        },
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

const summarizeValue = (value) => {
    if (Array.isArray(value)) {
        return {
            type: 'array',
            length: value.length,
            firstItemType: value.length ? typeof value[0] : 'empty',
            firstItemKeys: value.length && value[0] && typeof value[0] === 'object' ? Object.keys(value[0]).sort() : [],
        };
    }
    if (value && typeof value === 'object') {
        return { type: 'object', keys: Object.keys(value).sort() };
    }
    return { type: typeof value };
};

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
    assert.strictEqual(Number(search.page), 1);

    const measurement = assertResponseTemplate(await requestJson('POST', '/report-3d/measurement-statistics', { ...query, groupBy: 'day' }));
    assert.deepStrictEqual(measurement.units, { length: 'm', width: 'm', height: 'm', speed: 'km/h' });
    assert.strictEqual(Number(measurement.total), Number(measurement.complete) + Number(measurement.issues.zero) + Number(measurement.issues.missing) + Number(measurement.issues.invalid));
    for (const metric of ['length', 'width', 'height', 'speed']) {
        assert.strictEqual(
            measurement.distributions[metric].reduce((sum, item) => sum + Number(item.count || 0), 0),
            Number(measurement.complete),
            `histogram total mismatch for ${metric}`
        );
    }
    assert.strictEqual(measurement.lanes.reduce((sum, item) => sum + Number(item.total || 0), 0), Number(measurement.total));
    assert.strictEqual(measurement.vehicleClasses.reduce((sum, item) => sum + Number(item.total || 0), 0), Number(measurement.total));

    const summaryKeys = Object.keys(summary).sort();
    const measurementKeys = Object.keys(measurement).sort();
    return {
        overview: { contractVersion: overview.contractVersion, total: overview.kpis.totalRecords },
        summary: { total: summary.total, keys: summaryKeys },
        search: { total: search.total, page: search.page, pageSize: search.pageSize, itemKeys: search.items.length ? Object.keys(search.items[0]).sort() : [] },
        measurement: { total: measurement.total, complete: measurement.complete, keys: measurementKeys, units: measurement.units },
    };
}

async function checkPcdContract() {
    const { Transaction3DModel } = require('../dist/model/transaction-3d.model');
    const { parsePCDHeader } = require('../dist/common/pcd-header');
    const fixturePath = path.join(repositoryRoot, 'api', 'src', 'asset', 'pcd', '69848.pcd');
    const fixtureLines = fs.readFileSync(fixturePath, 'utf8').split(/\r?\n/);
    const header = parsePCDHeader(fixtureLines);
    assert.ok(header && typeof header === 'object');

    const document = await Transaction3DModel.findOne({ pathPCD: { $exists: true, $nin: ['', null] } }).sort({ timestamp: -1 }).lean().exec();
    assert.ok(document && document._id, 'no stored PCD transaction is available for the live response check');
    const response = await requestJson('GET', `/sensor-3d/pcd?id=${encodeURIComponent(String(document._id))}`);
    assert.strictEqual(response.status, 200);
    const data = response.body;
    assert.ok(data && typeof data === 'object');
    assert.deepStrictEqual(Object.keys(data).sort(), ['data', 'header']);
    assert.ok(Array.isArray(data.data));
    assert.ok(data.data.length > 0, 'live PCD response did not contain points');
    assert.ok(data.data.every((point) => Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)));
    return {
        fixture: path.relative(repositoryRoot, fixturePath),
        parsedHeader: header,
        transactionId: String(document._id),
        pointCount: data.data.length,
        responseKeys: Object.keys(data).sort(),
    };
}

async function checkWimContract() {
    const settingModule = require('../dist/service/setting-third-party.service');
    const httpModule = require('../dist/common/http-service');
    const { Sensor3DService } = require('../dist/service/sensor3d.service');
    const { Transaction3DModel } = require('../dist/model/transaction-3d.model');
    const originalGetByType = settingModule.SettingThirdPartyService.getByType;
    const originalPost = httpModule.HttpService.post;
    const calls = [];
    const mockUrl = 'http://wim-compatibility-mock.invalid/receive';
    const fixture = {
        id: 'compatibility-transaction-001',
        _id: new mongoose.Types.ObjectId(),
        pathPCD: 'public/sensor/pcd/compatibility.pcd',
        pathPCDImage: 'public/sensor/img/compatibility.pcd.jpeg',
        pathImage: 'public/lpr/images/compatibility.jpg',
        license_plate: 'กข-1234',
        province: 'ระยอง',
        lane: 2,
        typeCar: '6',
        timestamp: '2026-07-30T12:34:56.789Z',
        width: 2500,
        hight: 4100,
        long: 12400,
        stationId: 'station-01',
        stationIp: '127.0.0.1',
    };

    settingModule.SettingThirdPartyService.getByType = async (type) => type === 'central'
        ? [{ toObject: () => ({ url: mockUrl }) }]
        : [];
    httpModule.HttpService.post = async (url, payload, headers) => {
        calls.push({ url, payload, headers });
        return { ok: true };
    };
    await Transaction3DModel.updateOne(
        { _id: fixture._id },
        { $setOnInsert: { timestamp: new Date(fixture.timestamp) } },
        { upsert: true }
    ).exec();
    try {
        assert.strictEqual(await Sensor3DService.saveDatatoMainServer(fixture), true);
    } finally {
        settingModule.SettingThirdPartyService.getByType = originalGetByType;
        httpModule.HttpService.post = originalPost;
        await Transaction3DModel.deleteOne({ _id: fixture._id }).exec();
    }

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, mockUrl);
    assert.deepStrictEqual(calls[0].payload, {
        Id: fixture.id,
        pcdImg: fixture.pathPCDImage,
        lpr: fixture.pathImage,
        licensePlateNumber: fixture.license_plate,
        licensePlateProvince: fixture.province,
        lane: fixture.lane,
        vehicleType: fixture.typeCar,
        timeStamp: new Date(fixture.timestamp).getTime(),
        width: fixture.width,
        height: fixture.hight,
        length: fixture.long,
        stationId: fixture.stationId,
        stationIp: fixture.stationIp,
    });
    assert.strictEqual(typeof calls[0].payload.timeStamp, 'number');
    const completeResult = { destination: calls[0].url, sendCount: calls.length, payload: calls[0].payload };

    const incompleteFixtures = [
        { ...fixture, pathPCDImage: '' },
        { ...fixture, pathImage: '' },
        { ...fixture, license_plate: '', province: '' },
    ];
    for (const incompleteFixture of incompleteFixtures) {
        calls.length = 0;
        assert.strictEqual(await Sensor3DService.saveDatatoMainServer(incompleteFixture), null);
        assert.strictEqual(calls.length, 0, 'incomplete PCD/LPR/OCR data must not be sent to WIM');
    }
    return { ...completeResult, incompleteSendCount: 0 };
}

function checkSocketContract() {
    return new Promise((resolve, reject) => {
        const expectedEvents = ['data', 'graph', 'station', 'summary-type'];
        const observed = {};
        let connected = false;
        const socket = io(baseUrl, { reconnection: false, timeout: 5000 });
        const finish = (error) => {
            socket.close();
            if (error) return reject(error);
            try {
                assert.ok(connected, 'Socket.IO did not connect');
                assert.ok(Object.keys(observed).length >= 3, `expected at least three initial Socket.IO events, got ${Object.keys(observed)}`);
                resolve({ expectedEvents, observed });
            } catch (assertionError) {
                reject(assertionError);
            }
        };
        socket.on('connect', () => { connected = true; });
        socket.on('connect_error', (error) => finish(error));
        expectedEvents.forEach((eventName) => socket.on(eventName, (payload) => {
            if (!observed[eventName]) observed[eventName] = summarizeValue(payload);
        }));
        setTimeout(() => finish(), 5000);
    });
}

async function main() {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/3d';
    await mongoose.connect(mongoUri);
    try {
        const [httpContracts, pcd, wim, socket] = await Promise.all([
            checkHttpContracts(),
            checkPcdContract(),
            checkWimContract(),
            checkSocketContract(),
        ]);
        console.log(JSON.stringify({
            baseUrl,
            range: { startDate, stopDate },
            httpContracts,
            pcd,
            wim,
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
