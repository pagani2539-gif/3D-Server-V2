const assert = require('assert');
const fs = require('fs');
const path = require('path');

const repositoryRoot = path.resolve(__dirname, '..');
const apiRoot = fs.existsSync(path.join(repositoryRoot, 'api', 'src'))
  ? path.join(repositoryRoot, 'api')
  : repositoryRoot;
const webRoot = fs.existsSync(path.join(repositoryRoot, 'web'))
  ? path.join(repositoryRoot, 'web')
  : path.join(repositoryRoot, 'client');
const sourceRoot = path.join(apiRoot, 'src');
const distRoot = path.join(apiRoot, 'dist');

const read = (filePath) => fs.readFileSync(filePath, 'utf8');
const unique = (values) => Array.from(new Set(values));
const normalize = (value) => path.normalize(value);

const indexSource = read(path.join(sourceRoot, 'index.ts'));
const serverSource = read(path.join(sourceRoot, 'server.ts'));
const socketSource = read(path.join(sourceRoot, 'feature', 'transit-data.feature.ts'));
const sensorServiceSource = read(path.join(sourceRoot, 'service', 'sensor3d.service.ts'));
const pcdHttpSource = read(path.join(sourceRoot, 'service', 'pcd-http.service.ts'));
const authMiddlewareSource = read(path.join(sourceRoot, 'middlewhere', 'checkAuth.middlewhere.ts'));
const pm2Source = read(path.join(repositoryRoot, 'pm2.yaml'));
const rootPackage = JSON.parse(read(path.join(repositoryRoot, 'package.json')));
const webPackage = JSON.parse(read(path.join(webRoot, 'package.json')));

const mountedRoutes = unique(
  Array.from(indexSource.matchAll(/app\.use\(\s*['"]([^'"]+)['"]/g), (match) => match[1])
).sort();
const expectedMountedRoutes = [
  '/api',
  '/auth',
  '/file',
  '/operations',
  '/overview-snapshot',
  '/public',
  '/report-3d',
  '/sensor-3d',
  '/setting-device',
  '/station-config',
  '/system',
  '/user',
].sort();
assert.deepStrictEqual(mountedRoutes, expectedMountedRoutes, '3D-only mounted HTTP route prefixes changed');

assert.ok(/const PORT = 3210\b/.test(serverSource), 'API port changed from 3210');
assert.ok(/name\s*:\s*['"]3d-api['"]/.test(pm2Source), 'PM2 API process name changed');
assert.ok(/name\s*:\s*['"]3d-web['"]/.test(pm2Source), 'PM2 Web process name changed');
assert.ok(/start -p 3220/.test(pm2Source), 'Web production port changed from 3220');
assert.ok(String(webPackage.scripts.dev).includes('-p 3221'), 'Web development port changed from 3221');
assert.ok(String(webPackage.scripts.start).includes('-p 3220'), 'Web start port changed from 3220');
assert.ok(String(rootPackage.scripts.prod).includes('preflight:production'), 'Production start must run the release preflight');
assert.ok(String(rootPackage.scripts.prod).includes('--env production'), 'Production start must select PM2 production environment');
assert.ok(!indexSource.includes('cors({ origin: true })'), 'Production API must not reflect every CORS origin');
assert.ok(authMiddlewareSource.includes('checkAuth: checkToken'), 'Legacy checkAuth name must verify JWT');
assert.ok(socketSource.includes('socketIo.use('), 'Socket.IO handshake authentication is missing');
assert.ok(serverSource.indexOf('await DeploymentPreflightService.run()') < serverSource.indexOf('await listen()'), 'Deployment preflight must finish before the API listens');
assert.ok(serverSource.indexOf('await database') < serverSource.indexOf('await listen()'), 'MongoDB connection must finish before the API listens');

const socketEvents = unique(
  Array.from(socketSource.matchAll(/\.emit\(\s*['"]([^'"]+)['"]/g), (match) => match[1])
).sort();
assert.deepStrictEqual(
  socketEvents,
  ['data', 'graph', 'station', 'summary-type'],
  'Socket.IO event names changed'
);

for (const forbidden of [
  'saveDatatoMainServer',
  'trigerToParking',
  'SettingThirdPartyService',
  'StatusService.trickPacking',
  'wimDeliveryState',
]) {
  assert.ok(!sensorServiceSource.includes(forbidden), `Retired outbound integration remains in Sensor3DService: ${forbidden}`);
}
assert.ok(!socketSource.includes('saveDatatoMainServer'), 'Transaction stream must not send data to WIM/Central');
assert.ok(!socketSource.includes('trigerToParking'), 'Transaction stream must not send data to Parking');

assert.ok(
  pcdHttpSource.includes('export const PCDHttpService = { fetchExactPCD };'),
  'PCD HTTP service export changed'
);
assert.ok(
  pcdHttpSource.includes('PCD_HTTP_TIMEOUT_MS'),
  'PCD HTTP timeout configuration changed'
);
assert.ok(
  pcdHttpSource.includes("header.transitId === requestedTransitId"),
  'PCD identity validation changed'
);

const runtimePathsModule = require(path.join(distRoot, 'config', 'runtime-paths'));
const runtimePaths = runtimePathsModule.RuntimePaths;
assert.strictEqual(normalize(runtimePaths.serviceRoot), normalize(repositoryRoot), 'SERVICE_ROOT changed');
assert.strictEqual(normalize(runtimePaths.apiRoot), normalize(apiRoot), 'API_ROOT changed');
assert.strictEqual(normalize(runtimePaths.publicRoot), normalize(path.join(repositoryRoot, 'public')), 'PUBLIC_ROOT changed');
assert.strictEqual(normalize(runtimePaths.assetRoot), normalize(path.join(apiRoot, 'src', 'asset')), 'ASSET_ROOT changed');
assert.strictEqual(
  runtimePaths.storedPublicPath('sensor', 'pcd', '2026', '07'),
  'public/sensor/pcd/2026/07',
  'Stored public path format changed'
);
assert.strictEqual(
  normalize(runtimePaths.resolveStoredPath('public/sensor/pcd/example.pcd')),
  normalize(path.join(repositoryRoot, 'public', 'sensor', 'pcd', 'example.pcd')),
  'Stored path filesystem resolution changed'
);
assert.strictEqual(
  runtimePaths.toStoredPublicPath(path.join(repositoryRoot, 'public', 'lpr', 'images', 'example.jpg')),
  'public/lpr/images/example.jpg',
  'Filesystem path to stored path conversion changed'
);

for (const asset of [
  ['image', 'logo.jpg'],
  ['pdf-template', 'transaction.html'],
  ['xml', 'begin.xml'],
  ['xml', 'end.xml'],
]) {
  assert.ok(fs.existsSync(runtimePaths.assetPath(...asset)), `Required API asset missing: ${asset.join('/')}`);
}

console.log(JSON.stringify({
  layout: {
    repositoryRoot,
    apiRoot,
    webRoot,
    publicRoot: runtimePaths.publicRoot,
  },
  contracts: {
    mountedRouteCount: mountedRoutes.length,
    socketEvents,
    outboundBusinessIntegrations: [],
    security: {
      authenticatedHttp: true,
      authenticatedSocket: true,
      restrictedCors: true,
      failFastStartup: true,
    },
    apiPort: 3210,
    webPort: 3220,
    webDevPort: 3221,
  },
}, null, 2));
