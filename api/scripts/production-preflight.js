const assert = require('assert');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repositoryRoot = path.resolve(__dirname, '..', '..');
const allowDirtyWorktree = process.argv.includes('--allow-dirty-worktree');
require('dotenv').config({ path: path.join(repositoryRoot, '.env'), override: true });

const persistentSecret = (name) => {
    const configured = String(process.env[name] || '').trim();
    if (configured) return { value: configured, source: '.env' };

    const secretRoot = path.join(repositoryRoot, '.runtime', 'secrets');
    const secretPath = path.join(secretRoot, `${name.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}.secret`);
    fs.mkdirSync(secretRoot, { recursive: true });
    if (fs.existsSync(secretPath)) {
        return { value: fs.readFileSync(secretPath, 'utf8').trim(), source: '.runtime' };
    }

    const value = crypto.randomBytes(48).toString('base64');
    const temporaryPath = `${secretPath}.tmp-${process.pid}`;
    fs.writeFileSync(temporaryPath, `${value}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    fs.renameSync(temporaryPath, secretPath);
    return { value, source: '.runtime (generated)' };
};

const automaticOrigins = () => {
    const origins = new Set(['http://127.0.0.1:3220', 'http://localhost:3220']);
    const hostname = String(os.hostname() || '').trim();
    if (hostname) origins.add(`http://${hostname}:3220`);
    Object.values(os.networkInterfaces()).forEach(entries => {
        (entries || []).forEach(entry => {
            if (entry && entry.family === 'IPv4' && !entry.internal) origins.add(`http://${entry.address}:3220`);
        });
    });
    return Array.from(origins);
};

const issues = [];
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor !== 24) issues.push(`Node.js 24 is required; found ${process.versions.node}`);
if (process.env.NODE_ENV !== 'production') issues.push('NODE_ENV must be production');
const jwt = persistentSecret(process.env.JWT_KEY && !process.env.JWT_SECRET ? 'JWT_KEY' : 'JWT_SECRET');
if (jwt.value.length < 32) {
    issues.push('JWT_SECRET must contain at least 32 characters');
}
if (String(process.env.DEV_SEED_ADMIN || 'false').toLowerCase() === 'true') {
    issues.push('DEV_SEED_ADMIN must be false');
}
const configuredOrigins = String(process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
const origins = configuredOrigins.length ? configuredOrigins : automaticOrigins();
for (const origin of origins) {
    if (origin === '*') continue;
    try {
        const url = new URL(origin);
        assert.ok(['http:', 'https:'].includes(url.protocol));
        assert.strictEqual(url.pathname, '/');
        assert.ok(!url.search && !url.hash);
    } catch (_error) {
        issues.push(`Invalid CORS origin: ${origin}`);
    }
}

const networkScope = String(process.env.DEPLOYMENT_NETWORK_SCOPE || 'restricted-lan').trim().toLowerCase();
if (!['restricted-lan', 'private-vpn'].includes(networkScope)) {
    issues.push('DEPLOYMENT_NETWORK_SCOPE must be restricted-lan or private-vpn');
}

const requirePair = (leftName, rightName) => {
    const left = String(process.env[leftName] || '').trim();
    const right = String(process.env[rightName] || '').trim();
    if (Boolean(left) !== Boolean(right)) issues.push(`${leftName} and ${rightName} must be configured together`);
};
requirePair('PCD_HTTP_USER', 'PCD_HTTP_PASSWORD');
requirePair('BASIC_AUTH_USER', 'BASIC_AUTH_PASSWORD');
requirePair('MONGO_USER', 'MONGO_PASSWORD');

for (const requiredFile of ['api/package-lock.json', 'web/package-lock.json', 'pm2.yaml']) {
    if (!fs.existsSync(path.join(repositoryRoot, requiredFile))) issues.push(`Missing release file: ${requiredFile}`);
}

let commit = 'unavailable';
try {
    commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repositoryRoot, encoding: 'utf8' }).trim();
    const status = execFileSync('git', ['status', '--porcelain'], { cwd: repositoryRoot, encoding: 'utf8' }).trim();
    if (status && !allowDirtyWorktree) {
        issues.push('Git working tree must be clean before production deployment');
    }
} catch (_error) {
    issues.push('A Git checkout with a resolvable release commit is required');
}

const result = {
    contractVersion: 'production-preflight.v1',
    checkedAt: new Date().toISOString(),
    ready: issues.length === 0,
    nodeVersion: process.versions.node,
    commit,
    networkScope,
    allowedOriginCount: origins.length,
    originSource: configuredOrigins.length ? '.env' : 'automatic',
    jwtSecretSource: jwt.source,
    issues,
};
console.log(JSON.stringify(result, null, 2));
if (issues.length) process.exitCode = 1;
