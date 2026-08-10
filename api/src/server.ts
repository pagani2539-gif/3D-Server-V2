import http from "http";
import mongoose from "mongoose";
import { App } from "./index";
import { database } from "./config/database";
import { DeploymentPreflightService } from "./service/deployment-preflight.service";
import { DevAdminSeedService } from "./service/dev-admin-seed.service";
import { InitialAdminBootstrapService } from "./service/initial-admin-bootstrap.service";
import { StreamTransitFeature } from "./feature/transit-data.feature";
import { InitialFeature } from "./feature/innitial.feature";
import { Stream3DFeature } from "./feature/stream-3d.feature";

const PORT = 3210;
const server = http.createServer(App);

const listen = () => new Promise<void>((resolve, reject) => {
  server.once('error', reject);
  server.listen(PORT, () => {
    server.removeListener('error', reject);
    console.log(`Server is running http://localhost:${PORT}...`);
    resolve();
  });
});

const start = async () => {
  await DeploymentPreflightService.run();
  await database;
  console.log('Connected MongoDB');
  await InitialAdminBootstrapService.run();
  await DevAdminSeedService.run();

  StreamTransitFeature.attachSocket(server);
  await InitialFeature.startServer();
  StreamTransitFeature.SensorStream(server);
  await Stream3DFeature.connect3D();
  server.setTimeout(300000);
  await listen();
};

const fatal = (stage: string, error: any) => {
  console.error('[fatal]', JSON.stringify({
    timestamp: new Date().toISOString(),
    stage,
    error: error && error.message ? error.message : String(error),
  }));
  process.exitCode = 1;
};

process.on('unhandledRejection', (error) => {
  fatal('unhandled_rejection', error);
  process.exit(1);
});
process.on('uncaughtException', (error) => {
  fatal('uncaught_exception', error);
  process.exit(1);
});

start().catch(async (error) => {
  fatal('startup_failed', error);
  try { await mongoose.disconnect(); } catch (_disconnectError) { /* best effort */ }
  process.exit(1);
});

