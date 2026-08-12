const assert = require('assert');
const test = require('node:test');
const bcryptjs = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { AuthenticationService } = require('../dist/service/authentication.service');
const { LoginRateLimitService } = require('../dist/service/login-rate-limit.service');

test('authentication rejects unknown users and wrong passwords with the same response', async () => {
    const passwordHash = await bcryptjs.hash('correct-password', 8);
    const unknown = await AuthenticationService.signIn(null, { password: 'wrong-password' });
    const wrong = await AuthenticationService.signIn({ password: passwordHash }, { password: 'wrong-password' });

    assert.deepStrictEqual(unknown, wrong);
    assert.strictEqual(unknown.status, 401);
    assert.strictEqual(unknown.token, null);
});

test('authentication signs a short-lived token only after password verification', async () => {
    const passwordHash = await bcryptjs.hash('correct-password', 8);
    const startedAt = Math.floor(Date.now() / 1000);
    const result = await AuthenticationService.signIn({
        _id: 'user-1',
        email: 'operator@example.test',
        username: 'operator',
        permission: 'user',
        password: passwordHash,
        mustChangePassword: true,
        authVersion: 3,
    }, { password: 'correct-password' });
    const payload = jwt.decode(result.token);

    assert.strictEqual(result.status, 200);
    assert.strictEqual(payload.username, 'operator');
    assert.strictEqual(payload.mustChangePassword, true);
    assert.strictEqual(payload.authVersion, 3);
    assert.ok(payload.exp - startedAt >= (8 * 60 * 60) - 5);
    assert.ok(payload.exp - startedAt <= (8 * 60 * 60) + 5);
});

test('login rate limiting blocks after five failures and clears after success', () => {
    const req = { body: { username: 'rate-limit-test' }, ip: '127.0.0.77', socket: {} };
    const res = {
        headers: {},
        statusCode: 0,
        body: null,
        setHeader(name, value) { this.headers[name] = value; },
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
    let nextCalls = 0;
    const next = () => { nextCalls += 1; };

    for (let index = 0; index < 5; index += 1) LoginRateLimitService.recordFailure(req);
    LoginRateLimitService.check(req, res, next);
    assert.strictEqual(res.statusCode, 429);
    assert.strictEqual(nextCalls, 0);
    assert.ok(Number(res.headers['Retry-After']) > 0);

    LoginRateLimitService.clear(req);
    LoginRateLimitService.check(req, res, next);
    assert.strictEqual(nextCalls, 1);
});
