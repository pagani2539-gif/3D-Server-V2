const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const bcryptjs = require('bcryptjs');
const Joi = require('joi');
const { InitialAdminBootstrapService } = require('../dist/service/initial-admin-bootstrap.service');
const { signInSchema } = require('../dist/validator/user.validate');

test('empty production database receives one random initial administrator', async () => {
    const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), '3d-initial-admin-'));
    const credentialPath = path.join(temporaryRoot, 'initial-admin.txt');
    const users = [];
    const store = {
        countUsers: async () => users.length,
        createUser: async user => { users.push(user); },
    };

    try {
        const first = await InitialAdminBootstrapService.ensureInitialAdministrator(store, credentialPath);
        const second = await InitialAdminBootstrapService.ensureInitialAdministrator(store, credentialPath);
        const credentials = Object.fromEntries(
            fs.readFileSync(credentialPath, 'utf8').trim().split(/\r?\n/)
                .map(line => line.split(/=(.*)/s).slice(0, 2))
        );

        assert.strictEqual(first.created, true);
        assert.strictEqual(second.created, false);
        assert.strictEqual(users.length, 1);
        assert.strictEqual(users[0].username, 'admin');
        assert.strictEqual(users[0].permission, 'administrator');
        assert.strictEqual(credentials.password.length, 40);
        assert.strictEqual(await bcryptjs.compare(credentials.password, users[0].password), true);
        assert.strictEqual(Joi.validate({ username: 'admin', password: credentials.password }, signInSchema).error, null);
    } finally {
        fs.rmSync(temporaryRoot, { recursive: true, force: true });
    }
});

test('existing users prevent production bootstrap credentials from being created', async () => {
    const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), '3d-existing-admin-'));
    const credentialPath = path.join(temporaryRoot, 'initial-admin.txt');
    const store = {
        countUsers: async () => 1,
        createUser: async () => { throw new Error('must not create a user'); },
    };
    try {
        const result = await InitialAdminBootstrapService.ensureInitialAdministrator(store, credentialPath);
        assert.strictEqual(result.created, false);
        assert.strictEqual(fs.existsSync(credentialPath), false);
    } finally {
        fs.rmSync(temporaryRoot, { recursive: true, force: true });
    }
});
