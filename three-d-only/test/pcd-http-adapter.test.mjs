import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { PcdHttpAdapter } from '../dist/adapters/pcd-http-adapter.js';

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const close = (server) => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));

test('authenticates and classifies exact match versus rotating-slot mismatch', async () => {
  const server = createServer((request, response) => {
    if (request.method === 'POST') {
      response.writeHead(302, { 'set-cookie': ['PHPSESSID=test-session; Path=/'], location: '/login.php' });
      response.end();
      return;
    }
    if (request.headers.cookie !== 'PHPSESSID=test-session') {
      response.writeHead(302, { location: '/login.php' });
      response.end();
      return;
    }
    const requested = new URL(request.url, 'http://127.0.0.1').searchParams.get('id');
    const returned = requested === '42' ? '42' : '41';
    const body = `# Main [trs_id:${returned}] [pcd_name:transit_4.pcd]\nDATA ascii\n`;
    response.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-disposition': 'attachment; filename="transit_4.pcd"',
    });
    response.end(body);
  });
  const port = await listen(server);
  try {
    const adapter = new PcdHttpAdapter({
      baseUrl: `http://127.0.0.1:${port}/file_pcd_download.php`,
      username: 'admin',
      password: 'secret',
      timeoutMs: 1000,
    });
    const exact = await adapter.fetchByTransitId('42');
    assert.equal(exact.state, 'exact-match');
    assert.equal(exact.header.trsId, '42');
    assert.equal(exact.responseFilename, 'transit_4.pcd');
    const mismatch = await adapter.fetchByTransitId('99');
    assert.equal(mismatch.state, 'mismatch');
    assert.equal(mismatch.header.trsId, '41');
  } finally {
    await close(server);
  }
});

test('accepts a valid PCD body even when the Sensor responds with HTTP 302', async () => {
  const server = createServer((request, response) => {
    const requested = new URL(request.url, 'http://127.0.0.1').searchParams.get('id');
    const body = `# Main [trs_id:${requested}] [pcd_name:transit_4.pcd]\nDATA ascii\n`;
    response.writeHead(302, {
      'content-type': 'application/octet-stream',
      'content-disposition': 'attachment; filename="transit_4.pcd"',
      location: '/login.php',
    });
    response.end(body);
  });
  const port = await listen(server);
  try {
    const adapter = new PcdHttpAdapter({
      baseUrl: `http://127.0.0.1:${port}/file_pcd_download.php`,
      username: 'admin',
      password: 'secret',
      timeoutMs: 1000,
    });
    const result = await adapter.fetchByTransitId('103');
    assert.equal(result.state, 'exact-match');
    assert.equal(result.httpStatus, 302);
    assert.equal(result.header.trsId, '103');
  } finally {
    await close(server);
  }
});
