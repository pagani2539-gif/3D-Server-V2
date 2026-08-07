import { SensorTcpClient } from '../dist/transport/sensor-tcp-client.js';

const host = process.env.THREE_D_SENSOR_HOST || '192.168.121.103';
const port = Number(process.env.THREE_D_SENSOR_PORT || 12876);
const durationMs = Number(process.env.THREE_D_SMOKE_DURATION_MS || 30000);
const counts = new Map();
const transitIds = new Set();
const startedAt = new Date().toISOString();

const client = new SensorTcpClient({ host, port, reconnectInitialMs: 1000, reconnectMaxMs: 5000 }, (events) => {
  for (const event of events) {
    counts.set(event.type, (counts.get(event.type) || 0) + 1);
    if (event.attributes.id) transitIds.add(`${event.type}:${event.attributes.id}`);
  }
});

client.start();
setTimeout(() => {
  client.stop();
  process.stdout.write(`${JSON.stringify({
    startedAt,
    finishedAt: new Date().toISOString(),
    host,
    port,
    durationMs,
    counts: Object.fromEntries(counts),
    uniqueTransitEvents: transitIds.size,
  })}\n`);
}, durationMs).unref();
