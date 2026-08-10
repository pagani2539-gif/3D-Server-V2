const assert = require('assert');
const test = require('node:test');
const { SensorXmlFramer } = require('../dist/common/sensor-xml-framer');
const { parseSensorEvent } = require('../dist/common/sensor-event');

const begin = '<sensor id="1" type="LaserTransversal"><transit_begin id="1578" lane="1" lane_id="1578" time_iso_ms="2026-08-06T12:22:06.514" speed="0"/></sensor>';
const end = '<sensor id="1" type="LaserTransversal"><transit_end id="1578" lane="1" lane_id="1578" time_iso_ms="2026-08-06T12:22:11.323" speed="0" height="3670" width="2590" length="0" classification="401" class_id="5" class_name="Coach" direction="N"/></sensor>';
const discard = '<sensor id="1" type="LaserTransversal"><transit_discard id="1579" lane="1" lane_id="1579" time_iso_ms="2026-08-06T12:22:07.450"/></sensor>';

test('frames one XML event split across TCP chunks', () => {
    const framer = new SensorXmlFramer();
    assert.deepStrictEqual(framer.push(begin.slice(0, 23)).frames, []);
    assert.deepStrictEqual(framer.push(begin.slice(23, 91)).frames, []);
    assert.deepStrictEqual(framer.push(begin.slice(91)).frames, [begin]);
});

test('retains an opening Sensor token split exactly before its boundary character', () => {
    const framer = new SensorXmlFramer();
    assert.deepStrictEqual(framer.push('<sensor').frames, []);
    assert.deepStrictEqual(framer.push(begin.slice('<sensor'.length)).frames, [begin]);
});

test('frames multiple XML events delivered in one TCP chunk', () => {
    const framer = new SensorXmlFramer();
    assert.deepStrictEqual(framer.push(`${begin}${end}${discard}`).frames, [begin, end, discard]);
});

test('resynchronizes after junk and an incomplete Sensor frame', () => {
    const framer = new SensorXmlFramer();
    const batch = framer.push(`junk<sensor id="broken">${begin}`);
    assert.deepStrictEqual(batch.frames, [begin]);
    assert.ok(batch.discardedBytes > 0);
});

test('parses supported Sensor events into a stable envelope', async () => {
    const parsedBegin = await parseSensorEvent(begin);
    const parsedDiscard = await parseSensorEvent(discard);
    assert.deepStrictEqual({ type: parsedBegin.type, sensorId: parsedBegin.sensorId, transitId: parsedBegin.transitId, lane: parsedBegin.lane }, { type: 'transit_begin', sensorId: '1', transitId: '1578', lane: '1' });
    assert.strictEqual(parsedBegin.occurredAt.toISOString(), '2026-08-06T05:22:06.514Z');
    assert.strictEqual(parsedDiscard.type, 'transit_discard');
});
