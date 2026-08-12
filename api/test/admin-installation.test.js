const assert = require('assert');
const test = require('node:test');
const bcryptjs = require('bcryptjs');
const { AdminInstallationService } = require('../dist/service/admin-installation.service');

const createStore = (users = []) => ({
    users,
    countUsers: async () => users.length,
    findUser: async username => users.find(user => user.username === username) || null,
    listAdministrators: async () => users.filter(user => user.permission === 'administrator'),
    createUser: async user => { users.push({ _id: `user-${users.length + 1}`, ...user }); },
    updatePassword: async (id, passwordHash, mustChangePassword) => {
        const user = users.find(item => item._id === id);
        if (!user) throw new Error('user not found');
        user.password = passwordHash;
        user.mustChangePassword = mustChangePassword;
        user.authVersion = Number(user.authVersion || 0) + 1;
    },
    initializeDefault: async (id, passwordHash) => {
        const user = users.find(item => item._id === id);
        if (!user) throw new Error('user not found');
        user.password = passwordHash;
        user.permission = 'administrator';
        user.mustChangePassword = true;
        user.authVersion = Number(user.authVersion || 0) + 1;
    },
});

test('installer reports whether a database is new or already has administrators', async () => {
    const empty = await AdminInstallationService.inspect(createStore());
    assert.deepStrictEqual(empty, {
        userCount: 0,
        hasUsers: false,
        administrators: [],
        adminExists: false,
    });

    const existing = await AdminInstallationService.inspect(createStore([
        { _id: 'admin-1', username: 'admin', permission: 'administrator' },
    ]));
    assert.strictEqual(existing.userCount, 1);
    assert.strictEqual(existing.adminExists, true);
    assert.deepStrictEqual(existing.administrators, ['admin']);
});

test('installer creates one administrator only when a database is empty', async () => {
    const store = createStore();
    const password = 'Station-Admin-Password-2026';
    const result = await AdminInstallationService.createInitialAdministrator(store, password);

    assert.deepStrictEqual(result, { username: 'admin', created: true });
    assert.strictEqual(store.users.length, 1);
    assert.strictEqual(store.users[0].permission, 'administrator');
    assert.strictEqual(await bcryptjs.compare(password, store.users[0].password), true);

    await assert.rejects(
        AdminInstallationService.createInitialAdministrator(store, password),
        /already has users/
    );
});

test('every installation creates or resets admin to the temporary password without deleting other users', async () => {
    const users = [
        { _id: 'user-1', username: 'operator', permission: 'user', password: 'unchanged' },
        { _id: 'admin-1', username: 'admin', permission: 'administrator', password: 'old-hash', authVersion: 4 },
    ];
    const store = createStore(users);
    const result = await AdminInstallationService.initializeDefaultAdministrator(store);

    assert.deepStrictEqual(result, {
        username: 'admin', created: false, reset: true, mustChangePassword: true,
    });
    assert.strictEqual(users.length, 2);
    assert.strictEqual(users[0].password, 'unchanged');
    assert.strictEqual(await bcryptjs.compare('123456789', users[1].password), true);
    assert.strictEqual(users[1].mustChangePassword, true);
    assert.strictEqual(users[1].authVersion, 5);
});

test('installer can create a missing administrator without replacing existing users', async () => {
    const store = createStore([
        { _id: 'user-1', username: 'operator', permission: 'user' },
    ]);
    const result = await AdminInstallationService.createMissingAdministrator(
        store,
        'New-Administrator-Password'
    );
    assert.deepStrictEqual(result, { username: 'admin', created: true });
    assert.strictEqual(store.users.length, 2);
});

test('installer resets only an existing administrator', async () => {
    const store = createStore([
        { _id: 'admin-1', username: 'admin', permission: 'administrator', password: 'old-hash' },
    ]);
    const password = 'Recovered-Admin-Password-2026';
    const result = await AdminInstallationService.resetAdministrator(store, 'ADMIN', password);

    assert.deepStrictEqual(result, { username: 'admin', updated: true });
    assert.strictEqual(await bcryptjs.compare(password, store.users[0].password), true);

    const nonAdminStore = createStore([
        { _id: 'user-1', username: 'operator', permission: 'user' },
    ]);
    await assert.rejects(
        AdminInstallationService.resetAdministrator(nonAdminStore, 'operator', password),
        /non-administrator/
    );
});

test('installer rejects passwords shorter than eight characters', async () => {
    await assert.rejects(
        AdminInstallationService.createInitialAdministrator(createStore(), 'short'),
        /at least 8 characters/
    );
});
