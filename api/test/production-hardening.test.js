const assert = require('assert');
const http = require('http');
const test = require('node:test');
const jwt = require('jsonwebtoken');
const { HttpSecurity } = require('../dist/config/http-security');
const { DeploymentPreflightService } = require('../dist/service/deployment-preflight.service');
const { MiddleWhere } = require('../dist/middlewhere/checkAuth.middlewhere');
const { AuthenticationService } = require('../dist/service/authentication.service');
const { App } = require('../dist/index');
const { environment } = require('../dist/constant/environment');

const withEnvironment = async (values, run) => {
    const previous = {};
    Object.keys(values).forEach((key) => {
        previous[key] = process.env[key];
        if (values[key] === undefined) delete process.env[key];
        else process.env[key] = values[key];
    });
    try { return await run(); }
    finally {
        Object.keys(values).forEach((key) => {
            if (previous[key] === undefined) delete process.env[key];
            else process.env[key] = previous[key];
        });
    }
};

const responseDouble = () => ({
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

const requestApp = (port, method, requestPath, token = '', extraHeaders = {}) => new Promise((resolve, reject) => {
    const headers = { ...extraHeaders };
    if (token) headers.Authorization = `Bearer ${token}`;
    const req = http.request({ hostname: '127.0.0.1', port, path: requestPath, method, headers }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { body += chunk; });
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
});

test('production configuration rejects an explicitly weak secret and development seed', async () => {
    await withEnvironment({
        NODE_ENV: 'production', JWT_SECRET: 'short', JWT_KEY: undefined,
        DEV_SEED_ADMIN: 'true', CORS_ALLOWED_ORIGINS: '', DEPLOYMENT_NETWORK_SCOPE: '',
        PCD_HTTP_USER: '', PCD_HTTP_PASSWORD: '', BASIC_AUTH_USER: '', BASIC_AUTH_PASSWORD: '',
        MONGO_USER: '', MONGO_PASSWORD: '',
    }, () => {
        const result = DeploymentPreflightService.validateProductionConfiguration();
        assert.strictEqual(result.valid, false);
        assert.ok(result.issues.some(issue => issue.includes('JWT_SECRET')));
        assert.ok(result.issues.some(issue => issue.includes('DEV_SEED_ADMIN')));
    });
});

test('copy-only production defaults generate a secret and automatic LAN origins', async () => {
    await withEnvironment({
        NODE_ENV: 'production', JWT_SECRET: undefined, JWT_KEY: undefined,
        DEV_SEED_ADMIN: 'false', CORS_ALLOWED_ORIGINS: '', DEPLOYMENT_NETWORK_SCOPE: '',
        PCD_HTTP_USER: '', PCD_HTTP_PASSWORD: '', BASIC_AUTH_USER: '', BASIC_AUTH_PASSWORD: '',
        MONGO_USER: '', MONGO_PASSWORD: '',
    }, () => {
        const result = DeploymentPreflightService.validateProductionConfiguration();
        assert.strictEqual(result.valid, true, result.issues.join('; '));
        assert.ok(result.allowedOriginCount >= 2);
    });
});

test('production configuration accepts a complete restricted-LAN configuration', async () => {
    await withEnvironment({
        NODE_ENV: 'production', JWT_SECRET: '0123456789abcdef0123456789abcdef', JWT_KEY: undefined,
        DEV_SEED_ADMIN: 'false', CORS_ALLOWED_ORIGINS: 'http://127.0.0.1:3220,http://station.local:3220',
        DEPLOYMENT_NETWORK_SCOPE: 'restricted-lan', PCD_HTTP_USER: '', PCD_HTTP_PASSWORD: '',
        BASIC_AUTH_USER: '', BASIC_AUTH_PASSWORD: '', MONGO_USER: '', MONGO_PASSWORD: '',
    }, () => {
        const result = DeploymentPreflightService.validateProductionConfiguration();
        assert.strictEqual(result.valid, true, result.issues.join('; '));
    });
});

test('production configuration accepts the explicit wildcard CORS mode', async () => {
    await withEnvironment({
        NODE_ENV: 'production', JWT_SECRET: '0123456789abcdef0123456789abcdef', JWT_KEY: undefined,
        DEV_SEED_ADMIN: 'false', CORS_ALLOWED_ORIGINS: '*', DEPLOYMENT_NETWORK_SCOPE: 'restricted-lan',
        PCD_HTTP_USER: '', PCD_HTTP_PASSWORD: '', BASIC_AUTH_USER: '', BASIC_AUTH_PASSWORD: '',
        MONGO_USER: '', MONGO_PASSWORD: '',
    }, () => {
        const result = DeploymentPreflightService.validateProductionConfiguration();
        assert.strictEqual(result.valid, true, result.issues.join('; '));
        assert.strictEqual(result.allowedOriginCount, 1);
    });
});

test('production CORS rejects unlisted browser origins', async () => {
    await withEnvironment({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: 'http://station.local:3220' }, () => {
        assert.strictEqual(HttpSecurity.isOriginAllowed('http://station.local:3220'), true);
        assert.strictEqual(HttpSecurity.isOriginAllowed('https://untrusted.example'), false);
        assert.strictEqual(HttpSecurity.isOriginAllowed(undefined), true);
    });
});

test('explicit wildcard CORS accepts every browser origin in production', async () => {
    await withEnvironment({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: '*' }, () => {
        assert.strictEqual(HttpSecurity.isOriginAllowed('http://192.168.1.20:3220'), true);
        assert.strictEqual(HttpSecurity.isOriginAllowed('http://203.0.113.20:3220'), true);
        assert.strictEqual(HttpSecurity.isOriginAllowed('https://station.example.test'), true);
        assert.strictEqual(HttpSecurity.isOriginAllowed('null'), true);
    });
});

test('wildcard CORS reflects the requesting origin for the HTTP API', async () => {
    await withEnvironment({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: '*' }, async () => {
        const server = http.createServer(App);
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        try {
            const origin = 'https://station.example.test';
            const address = server.address();
            const response = await requestApp(address.port, 'GET', '/', '', { Origin: origin });
            assert.strictEqual(response.status, 200);
            assert.strictEqual(response.headers['access-control-allow-origin'], origin);
        } finally {
            await new Promise(resolve => server.close(resolve));
        }
    });
});

test('legacy checkAuth name now verifies a Bearer token', async () => {
    const token = 'verified-token';
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = responseDouble();
    let nextCalls = 0;
    const originalVerify = AuthenticationService.verifyIdToken;
    AuthenticationService.verifyIdToken = async value => {
        if (!value) throw new Error('missing');
        return { id: 'user-1', permission: 'user', mustChangePassword: false };
    };
    try {
        await MiddleWhere.checkAuth(req, res, () => { nextCalls += 1; });
        assert.strictEqual(nextCalls, 1);
        assert.strictEqual(req.userData.id, 'user-1');

        const missingRes = responseDouble();
        await MiddleWhere.checkAuth({ headers: {} }, missingRes, () => {});
        assert.strictEqual(missingRes.statusCode, 401);
    } finally {
        AuthenticationService.verifyIdToken = originalVerify;
    }
});

test('temporary administrator token can only access password change', async () => {
    const originalVerify = AuthenticationService.verifyIdToken;
    AuthenticationService.verifyIdToken = async () => ({
        id: 'admin-1', permission: 'administrator', mustChangePassword: true,
    });
    try {
        const blocked = responseDouble();
        await MiddleWhere.checkAuth({ headers: { authorization: 'Bearer temporary' }, baseUrl: '/system', path: '/health' }, blocked, () => {});
        assert.strictEqual(blocked.statusCode, 403);
        assert.strictEqual(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED');

        let nextCalls = 0;
        await MiddleWhere.checkAuth({ headers: { authorization: 'Bearer temporary' }, baseUrl: '/user', path: '/change-password' }, responseDouble(), () => { nextCalls += 1; });
        assert.strictEqual(nextCalls, 1);
    } finally {
        AuthenticationService.verifyIdToken = originalVerify;
    }
});

test('administrator middleware relies on permission rather than a privileged username', () => {
    const rejected = responseDouble();
    MiddleWhere.checkAdmin({ userData: { username: 'admin', permission: 'user' } }, rejected, () => {});
    assert.strictEqual(rejected.statusCode, 403);

    let nextCalls = 0;
    MiddleWhere.checkAdmin({ userData: { username: 'operator', permission: 'administrator' } }, responseDouble(), () => { nextCalls += 1; });
    assert.strictEqual(nextCalls, 1);
});

test('HTTP routes enforce authentication without changing their paths', async () => {
    const server = http.createServer(App);
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const originalVerify = AuthenticationService.verifyIdToken;
    AuthenticationService.verifyIdToken = async token => {
        const normalized = String(token || '').replace(/^Bearer\s+/i, '');
        if (!normalized) throw new Error('missing');
        return jwt.verify(normalized, environment.JWT_SECRET);
    };
    try {
        const address = server.address();
        const root = await requestApp(address.port, 'GET', '/');
        assert.strictEqual(root.status, 200);
        assert.strictEqual(root.headers['x-content-type-options'], 'nosniff');
        assert.strictEqual(root.headers['x-frame-options'], 'DENY');

        for (const [method, requestPath] of [
            ['GET', '/system/health'],
            ['GET', '/sensor-3d/pcd?id=000000000000000000000000'],
            ['POST', '/report-3d/summary'],
            ['GET', '/file/download-file?id=000000000000000000000000'],
        ]) {
            const response = await requestApp(address.port, method, requestPath);
            assert.strictEqual(response.status, 401, `${method} ${requestPath} must require authentication`);
        }

        const secret = environment.JWT_SECRET;
        const userToken = jwt.sign({ id: 'user-1', permission: 'user' }, secret, { expiresIn: '1h' });
        const stationUpdate = await requestApp(address.port, 'PUT', '/station-config', userToken);
        assert.strictEqual(stationUpdate.status, 403);
    } finally {
        AuthenticationService.verifyIdToken = originalVerify;
        await new Promise(resolve => server.close(resolve));
    }
});
