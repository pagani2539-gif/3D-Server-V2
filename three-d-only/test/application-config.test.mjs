import assert from 'node:assert/strict';
import test from 'node:test';
import applicationConfig from '../dist/runtime/application-config.js';

const { RuntimeConfigError, loadApplicationConfig } = applicationConfig;

const base = {
  THREE_D_SENSOR_HOST: '127.0.0.1',
  THREE_D_SENSOR_PORT: '12876',
  THREE_D_PCD_URL: 'http://127.0.0.1/file_pcd_download.php',
  THREE_D_PCD_USER: 'user',
  THREE_D_PCD_PASSWORD: 'secret',
  THREE_D_ARTIFACT_ROOT: 'C:/three-d-artifacts',
};

test('loads safe application defaults and keeps WIM disabled', () => {
  const config = loadApplicationConfig(base);
  assert.equal(config.apiPort, 3103);
  assert.equal(config.healthPort, 3104);
  assert.equal(config.wimEnabled, false);
});

test('rejects missing PCD credentials and invalid ports', () => {
  assert.throws(() => loadApplicationConfig({ ...base, THREE_D_PCD_PASSWORD: '' }), RuntimeConfigError);
  assert.throws(() => loadApplicationConfig({ ...base, THREE_D_API_PORT: '0' }), RuntimeConfigError);
});
