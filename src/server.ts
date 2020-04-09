import http from "http";
import { App } from "./index";

const PORT = 9090;
const server = http.createServer(App);
import { InitialFeature } from "./feature/innitial.feature";
// InitialFeature.startServer();

import { StreamDataFeature } from "./feature/stream-data.feature";
// StreamDataFeature.parkingStream(server);

server.setTimeout(60000).listen(PORT, () =>
  console.log(`Server is running http://localhost:${PORT}...`)
);

