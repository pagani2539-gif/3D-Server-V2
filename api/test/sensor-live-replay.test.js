const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const { SensorXmlFramer } = require('../dist/common/sensor-xml-framer');
const { parseSensorEvent } = require('../dist/common/sensor-event');
const { buildSensorProcessingKey, buildTransactionEventKey } = require('../dist/common/sensor-transaction-key');

const capturePath = path.resolve(__dirname, '..', '..', 'docs', '3d-sensor-live-2026-08-06.log');
const rawCapture = fs.readFileSync(capturePath, 'utf8');
const xmlStream = (rawCapture.match(/<sensor\b[^\r\n]*<\/sensor>/g) || []).join('');

test('replays the real Sensor capture through irregular TCP chunk boundaries', async () => {
    const framer = new SensorXmlFramer();
    const frames = [];
    const chunkPattern = [1, 7, 64, 3, 511, 19, 2048, 2, 97];
    let offset = 0;
    let chunkIndex = 0;
    while (offset < xmlStream.length) {
        const size = chunkPattern[chunkIndex % chunkPattern.length];
        frames.push(...framer.push(xmlStream.slice(offset, offset + size)).frames);
        offset += size;
        chunkIndex += 1;
    }
    assert.strictEqual(framer.pendingLength(), 0);
    assert.strictEqual(frames.length, 12);
    const events = await Promise.all(frames.map(parseSensorEvent));
    const counts = events.reduce((result, event) => ({ ...result, [event.type]: (result[event.type] || 0) + 1 }), {});
    assert.deepStrictEqual(counts, { sensor_status: 1, transit_begin: 5, transit_discard: 1, heartbeat: 1, traffic_status: 1, transit_end: 3 });
    const endedIds = new Set(events.filter((event) => event.type === 'transit_end').map((event) => event.transitId));
    const discardedIds = new Set(events.filter((event) => event.type === 'transit_discard').map((event) => event.transitId));
    assert.ok(endedIds.has('1578'));
    assert.ok(discardedIds.has('1579'));
});

test('builds stable event keys and separates reused transit IDs by timestamp', () => {
    const first = buildTransactionEventKey('ST01', 1, 1578, '2026-08-06T12:22:11.323+07:00');
    const duplicate = buildTransactionEventKey('ST01', '1', '1578', new Date('2026-08-06T05:22:11.323Z'));
    const reused = buildTransactionEventKey('ST01', 1, 1578, '2026-08-07T12:22:11.323+07:00');
    assert.strictEqual(first, duplicate);
    assert.notStrictEqual(first, reused);
    assert.strictEqual(buildSensorProcessingKey('192.168.121.103', 1, 1578, 'event-time'), '192.168.121.103|1|1578|event-time');
});
