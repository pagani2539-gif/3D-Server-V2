import { PcdHttpAdapter } from '../dist/adapters/pcd-http-adapter.js';
import { SensorTcpClient } from '../dist/transport/sensor-tcp-client.js';

const sensorHost = process.env.THREE_D_SENSOR_HOST || '192.168.121.103';
const sensorPort = Number(process.env.THREE_D_SENSOR_PORT || 12876);
const pcdBaseUrl = process.env.THREE_D_PCD_BASE_URL || `http://${sensorHost}/file_pcd_download.php`;
const username = process.env.THREE_D_PCD_USER;
const password = process.env.THREE_D_PCD_PASSWORD;
const durationMs = Number(process.env.THREE_D_PCD_SMOKE_DURATION_MS || 60000);

if (!username || !password) {
  throw new Error('THREE_D_PCD_USER and THREE_D_PCD_PASSWORD are required');
}

const pcd = new PcdHttpAdapter({ baseUrl: pcdBaseUrl, username, password, timeoutMs: 10000 });
let finished = false;
let timer;

const finish = (result) => {
  if (finished) return;
  finished = true;
  clearTimeout(timer);
  client.stop();
  process.stdout.write(`${JSON.stringify(result)}\n`);
};

const client = new SensorTcpClient({ host: sensorHost, port: sensorPort, reconnectInitialMs: 1000, reconnectMaxMs: 5000 }, (events) => {
  const end = events.find((event) => event.type === 'transit_end' && event.attributes.id);
  if (!end || finished) return;
  const transitId = end.attributes.id;
  void pcd.fetchByTransitId(transitId).then((artifact) => finish({
    finishedAt: new Date().toISOString(),
    sensor: `${sensorHost}:${sensorPort}`,
    requestedTransitId: transitId,
    httpStatus: artifact.httpStatus,
    contentType: artifact.contentType,
    contentLength: artifact.contentLength,
    responseFilename: artifact.responseFilename,
    returnedPcdTransitId: artifact.header.trsId,
    state: artifact.state,
    durationMs: artifact.durationMs,
  })).catch((error) => finish({
    finishedAt: new Date().toISOString(),
    sensor: `${sensorHost}:${sensorPort}`,
    requestedTransitId: transitId,
    state: 'error',
    error: error instanceof Error ? error.message : String(error),
  }));
});

client.start();
timer = setTimeout(() => finish({
  finishedAt: new Date().toISOString(),
  sensor: `${sensorHost}:${sensorPort}`,
  state: 'no-transit-end-within-window',
}), durationMs);
