const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const { App } = require('../dist/index');

const request = (port, path, body) => new Promise((resolve, reject) => {
  const payload = JSON.stringify(body);
  const req = http.request({
    hostname: '127.0.0.1',
    port,
    path,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
  }, (res) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => resolve({ status: res.statusCode, body: data }));
  });
  req.on('error', reject);
  req.write(payload);
  req.end();
});

const server = http.createServer(App);
server.listen(0, async () => {
  try {
    const port = server.address().port;
    const response = await request(port, '/report-3d/vehicle-class-summary', {
      startDate: '01-07-2026 00:00',
      stopDate: '30-07-2026 23:59',
    });
    assert.strictEqual(response.status, 200);
    const payload = JSON.parse(response.body);
    assert.ok(payload.data && Number(payload.data.total) > 0);
    assert.strictEqual(payload.data.groups.reduce((sum, item) => sum + Number(item.count || 0), 0), Number(payload.data.total));
    console.log(JSON.stringify({ route: '/report-3d/vehicle-class-summary', status: response.status, total: payload.data.total, groups: payload.data.groups.length, authNote: 'legacy checkAuth middleware allows this route without token' }));
  } catch (error) {
    console.error(`LIVE_ROUTE_SMOKE_FAILED: ${error.stack || error.message}`);
    process.exitCode = 1;
  } finally {
    server.close(async () => {
      await mongoose.disconnect().catch(() => undefined);
    });
  }
});
