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
const pm2Source = read(path.join(repositoryRoot, 'pm2.yaml'));
const webPackage = JSON.parse(read(path.join(webRoot, 'package.json')));

const mountedRoutes = unique(
  Array.from(indexSource.matchAll(/app\.use\(\s*['"]([^'"]+)['"]/g), (match) => match[1])
).sort();
const expectedMountedRoutes = [
  '/address',
  '/api',
  '/auth',
  '/category',
  '/contact',
  '/content',
  '/counter',
  '/file',
  '/overview-snapshot',
  '/parking',
  '/product',
  '/provice',
  '/public',
  '/report',
  '/report-3d',
  '/sensor',
  '/sensor-3d',
  '/setting',
  '/setting-device',
  '/setting-third-party',
  '/slide',
  '/system',
  '/user',
].sort();
assert.deepStrictEqual(mountedRoutes, expectedMountedRoutes, 'Mounted HTTP route prefixes changed');

assert.ok(/const PORT = 3210\b/.test(serverSource), 'API port changed from 3210');
assert.ok(/name\s*:\s*['"]3d-api['"]/.test(pm2Source), 'PM2 API process name changed');
assert.ok(/name\s*:\s*['"]3d-web['"]/.test(pm2Source), 'PM2 Web process name changed');
assert.ok(/start -p 3220/.test(pm2Source), 'Web production port changed from 3220');
assert.ok(String(webPackage.scripts.dev).includes('-p 3221'), 'Web development port changed from 3221');
assert.ok(String(webPackage.scripts.start).includes('-p 3220'), 'Web start port changed from 3220');

const socketEvents = unique(
  Array.from(socketSource.matchAll(/\.emit\(\s*['"]([^'"]+)['"]/g), (match) => match[1])
).sort();
assert.deepStrictEqual(
  socketEvents,
  ['data', 'graph', 'station', 'summary-type'],
  'Socket.IO event names changed'
);

const wimFunction = sensorServiceSource.slice(
  sensorServiceSource.indexOf('const saveDatatoMainServer'),
  sensorServiceSource.indexOf('// Function S3D-08')
);
const expectedWimMappings = {
  Id: "data['id']",
  pcdImg: "data['pathPCDImage']",
  lpr: "data['pathImage']",
  licensePlateNumber: "data['license_plate']",
  licensePlateProvince: "data['province']",
  lane: "data['lane']",
  vehicleType: "data['typeCar']",
  width: "data['width']",
  height: "data['hight']",
  length: "data['long']",
  stationId: "data['stationId']",
  stationIp: "data['stationIp']",
};
for (const [field, expression] of Object.entries(expectedWimMappings)) {
  assert.ok(
    wimFunction.includes(`${field}: ${expression}`),
    `WIM mapping changed for ${field}`
  );
}
assert.ok(
  /timeStamp:\s*moment\(data\['timestamp'\]\)\.toDate\(\)\.getTime\(\)/.test(wimFunction),
  'WIM timestamp mapping or millisecond conversion changed'
);
assert.ok(
  /HttpService\.post\(`\$\{element\.url\}`,\s*params,\s*\{\}\)/.test(wimFunction),
  'WIM POST destination call changed'
);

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
  ['json', 'provice.json'],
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
    wimFields: [...Object.keys(expectedWimMappings), 'timeStamp'],
    apiPort: 3210,
    webPort: 3220,
    webDevPort: 3221,
  },
}, null, 2));
