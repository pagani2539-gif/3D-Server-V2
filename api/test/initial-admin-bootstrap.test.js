const assert = require('assert');
const test = require('node:test');
const bcryptjs = require('bcryptjs');
const Joi = require('joi');
const { InitialAdminBootstrapService } = require('../dist/service/initial-admin-bootstrap.service');
const { signInSchema } = require('../dist/validator/user.validate');

test('empty production database receives the default administrator and requires a password change', async () => {
    const users = [];
    const store = {
        countUsers: async () => users.length,
        createUser: async user => { users.push(user); },
    };

    const first = await InitialAdminBootstrapService.ensureInitialAdministrator(store);
    const second = await InitialAdminBootstrapService.ensureInitialAdministrator(store);

    assert.strictEqual(first.created, true);
    assert.strictEqual(second.created, false);
    assert.strictEqual(users.length, 1);
    assert.strictEqual(users[0].username, 'admin');
    assert.strictEqual(users[0].permission, 'administrator');
    assert.strictEqual(users[0].mustChangePassword, true);
    assert.strictEqual(users[0].authVersion, 1);
    assert.strictEqual(await bcryptjs.compare('123456789', users[0].password), true);
    assert.strictEqual(Joi.validate({ username: 'admin', password: '123456789' }, signInSchema).error, null);
});

test('existing users prevent production bootstrap credentials from being created', async () => {
    const store = {
        countUsers: async () => 1,
        createUser: async () => { throw new Error('must not create a user'); },
    };
    const result = await InitialAdminBootstrapService.ensureInitialAdministrator(store);
    assert.strictEqual(result.created, false);
});
