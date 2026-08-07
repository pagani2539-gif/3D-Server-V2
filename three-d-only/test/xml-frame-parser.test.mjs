import assert from 'node:assert/strict';
import test from 'node:test';
import { XmlFrameBuffer, parseSensorFrame } from '../dist/transport/xml-frame-parser.js';

test('parses a complete sensor frame and preserves transit id', () => {
  const events = parseSensorFrame('<sensor id="1"><transit_begin id="42" lane="3"/><transit_end id="42" lane="3" height="4000"/></sensor>');
  assert.deepEqual(events.map((event) => event.type), ['transit_begin', 'transit_end']);
  assert.equal(events[1].attributes.id, '42');
  assert.equal(events[1].attributes.height, '4000');
});

test('reassembles fragmented and combined TCP frames', () => {
  const buffer = new XmlFrameBuffer();
  assert.deepEqual(buffer.push('<sensor id="1"><transit_begin id="1"'), []);
  const events = buffer.push(' lane="1"/></sensor><sensor id="1"><transit_discard id="2"/></sensor>');
  assert.deepEqual(events.map((event) => event.type), ['transit_begin', 'transit_discard']);
  assert.equal(buffer.pendingBytes(), 0);
});
