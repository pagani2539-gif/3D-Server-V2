const path = require('path');
const mongoose = require('mongoose');

const repositoryRoot = path.resolve(__dirname, '..', '..');
require('dotenv').config({ path: path.join(repositoryRoot, '.env'), override: true });

const readPassword = () => new Promise((resolve, reject) => {
    let value = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { value += chunk; });
    process.stdin.on('end', () => resolve(value.replace(/\r?\n$/, '')));
    process.stdin.on('error', reject);
});

const run = async () => {
    const mode = String(process.argv[2] || 'status').trim().toLowerCase();
    const username = String(process.argv[3] || 'admin').trim().toLowerCase();
    if (!['status', 'initialize-default', 'create-default', 'create-initial', 'create-admin', 'reset'].includes(mode)) {
        throw new Error(`Unsupported administrator installation mode: ${mode}`);
    }

    const { database } = require('../dist/config/database');
    const { AdminInstallationService } = require('../dist/service/admin-installation.service');
    await database;

    let result;
    if (mode === 'status') {
        result = await AdminInstallationService.inspect();
    } else if (mode === 'initialize-default') {
        result = await AdminInstallationService.initializeDefaultAdministrator();
    } else if (mode === 'create-default') {
        result = await AdminInstallationService.createDefaultInitialAdministrator();
    } else {
        const password = await readPassword();
        if (mode === 'create-initial') {
            result = await AdminInstallationService.createInitialAdministrator(
                AdminInstallationService.mongooseStore,
                password
            );
        } else if (mode === 'create-admin') {
            result = await AdminInstallationService.createMissingAdministrator(
                AdminInstallationService.mongooseStore,
                password
            );
        } else {
            result = await AdminInstallationService.resetAdministrator(
                AdminInstallationService.mongooseStore,
                username,
                password
            );
        }
    }

    console.log(JSON.stringify({ ok: true, mode, ...result }));
};

run()
    .catch(error => {
        console.error(`[admin-installation] ${error && error.message ? error.message : String(error)}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        try { await mongoose.disconnect(); } catch (_error) { /* best effort */ }
    });
