import http from "http";
import { App } from "./index";

const PORT = 9090;
const server = http.createServer(App);
// import { InitialFeature } from "./feature/innitial.feature";
// InitialFeature.startServer();

// import { StreamDataFeature } from "./feature/stream-data.feature";
// StreamDataFeature.parkingStream(server);

import { StreamTransitFeature } from "./feature/transit-data.feature";
StreamTransitFeature.SensorStream(server);

import { Stream3DFeature } from "./feature/stream-3d.feature";
Stream3DFeature.connect3D();

server.setTimeout(60000).listen(PORT, () =>
  console.log(`Server is running http://localhost:${PORT}...`)
);

