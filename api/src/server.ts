import http from "http";
import { App } from "./index";
import { DeploymentPreflightService } from "./service/deployment-preflight.service";

const PORT = 3210;
const server = http.createServer(App);
import { InitialFeature } from "./feature/innitial.feature";
import { StreamTransitFeature } from "./feature/transit-data.feature";

import { Stream3DFeature } from "./feature/stream-3d.feature";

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

