import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import test from 'node:test';
import { SensorTcpClient } from '../dist/transport/sensor-tcp-client.js';

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const close = (server) => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));

test('receives fragmented XML through TCP and can stop cleanly', async () => {
  const server = createServer((socket) => {
    socket.write('<sensor id="1"><transit_end id="77" lane="2"');
    setTimeout(() => socket.end('/></sensor>'), 10);
  });
  const port = await listen(server);
  const received = new Promise((resolve) => {
    const client = new SensorTcpClient({ host: '127.0.0.1', port, reconnectInitialMs: 20, reconnectMaxMs: 50 }, (events) => {
      resolve({ client, events });
    });
    client.start();
  });
  const result = await received;
  result.client.stop();
  assert.equal(result.events[0].type, 'transit_end');
  assert.equal(result.events[0].attributes.id, '77');
  await close(server);
});
