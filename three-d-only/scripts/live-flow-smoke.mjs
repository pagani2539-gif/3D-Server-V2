import { PcdHttpAdapter } from '../dist/adapters/pcd-http-adapter.js';
import { InMemoryTransitRepository } from '../dist/persistence/transit-repository.js';
import { ThreeDFlowService } from '../dist/service/three-d-flow-service.js';
import { SensorTcpClient } from '../dist/transport/sensor-tcp-client.js';

const sensorHost = process.env.THREE_D_SENSOR_HOST || '192.168.121.103';
const sensorPort = Number(process.env.THREE_D_SENSOR_PORT || 12876);
const pcdBaseUrl = process.env.THREE_D_PCD_BASE_URL || `http://${sensorHost}/file_pcd_download.php`;
const username = process.env.THREE_D_PCD_USER;
const password = process.env.THREE_D_PCD_PASSWORD;
const durationMs = Number(process.env.THREE_D_FLOW_SMOKE_DURATION_MS || 60000);

if (!username || !password) throw new Error('THREE_D_PCD_USER and THREE_D_PCD_PASSWORD are required');

const repository = new InMemoryTransitRepository();
const pcdFetcher = new PcdHttpAdapter({ baseUrl: pcdBaseUrl, username, password, timeoutMs: 10000 });
const flow = new ThreeDFlowService(repository, pcdFetcher, undefined, {
  maxAttempts: 3,
  maxWaitMs: 12000,
  initialDelayMs: 1000,
  maxDelayMs: 2000,
});

let finished = false;
let eventQueue = Promise.resolve();
let timer;

const finish = async (summary) => {
  if (finished) return;
  finished = true;
  clearTimeout(timer);
  client.stop();
  process.stdout.write(`${JSON.stringify(summary)}\n`);
};

const client = new SensorTcpClient({ host: sensorHost, port: sensorPort, reconnectInitialMs: 1000, reconnectMaxMs: 5000 }, (events) => {
  eventQueue = eventQueue.then(async () => {
    for (const event of events) {
      if (finished) return;
      const result = await flow.handleEvent(event);
      if (!result.pcd) continue;
      const saved = await repository.get(result.change.record.key);
      await finish({
        finishedAt: new Date().toISOString(),
        sensor: `${sensorHost}:${sensorPort}`,
        transitId: result.change.record.transitId,
        attempts: result.pcd.attempts,
        exact: result.pcd.exact,
        state: saved && saved.state,
        pcdHeaderTransitId: saved && saved.pcd && saved.pcd.header.trsId,
        pcdState: saved && saved.pcd && saved.pcd.state,
        parsedPointCount: result.pcd.processing && result.pcd.processing.pointCount,
        repository: 'in-memory-only',
      });
      return;
    }
  }).catch(async (error) => finish({
    finishedAt: new Date().toISOString(),
    sensor: `${sensorHost}:${sensorPort}`,
    state: 'error',
    error: error instanceof Error ? error.message : String(error),
  }));
});

client.start();
timer = setTimeout(async () => {
  await eventQueue;
  await finish({
    finishedAt: new Date().toISOString(),
    sensor: `${sensorHost}:${sensorPort}`,
    state: 'no-pcd-terminal-result-within-window',
    repository: 'in-memory-only',
  });
}, durationMs);
