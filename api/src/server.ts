import http from "http";
import { App } from "./index";
import { DeploymentPreflightService } from "./service/deployment-preflight.service";
import { StreamTransitFeature } from "./feature/transit-data.feature";
import { InitialFeature } from "./feature/innitial.feature";
import { Stream3DFeature } from "./feature/stream-3d.feature";

const PORT = 3210;
const server = http.createServer(App);
// Attach Socket.IO before asynchronous startup checks finish so browser polling
// does not receive a transient 404 while the API is already listening.
StreamTransitFeature.attachSocket(server);

const startFeatures = () => {
  InitialFeature.startServer();
  StreamTransitFeature.SensorStream(server);
  Stream3DFeature.connect3D();
};

// Validate local PCD storage before opening Sensor connections. PCD files are
// retrieved from the Sensor over HTTP after transit_end.
DeploymentPreflightService.run()
  .catch((error) => console.error("[deployment-preflight] failed", error))
  .then(startFeatures);

server.setTimeout(300000).listen(PORT, () =>
  console.log(`Server is running http://localhost:${PORT}...`)
);

