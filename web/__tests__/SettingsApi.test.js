import { canRestartApi, fetchStationConfig, fetchSystemSettings, restartApi, saveStation, validateDevice, validateDevices } from '../lib/settingsApi';

const validDevice = {
  lane: 1,
  sensorServer: '192.168.121.103',
  sensorPort: 12876,
  cameraServer: 'http://camera.local/capture',
  overviewEnabled: true,
  overviewCameraServer: 'http://overview.local/snap.jpg',
  overviewSnapshotDelayMs: 0,
  pcdServer: 'http://sensor.local/file_pcd_download.php',
  class_id: ['5', '6', '7'],
};

describe('system configuration from API and validation', () => {
  it('uses device configuration returned by the Settings API without a hardcoded fallback', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [validDevice] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { code: '01', name: '3D Station', ip: '10.0.0.1' } }) });

    await expect(fetchSystemSettings('token')).resolves.toMatchObject({ devices: [validDevice], station: { code: '01' } });
    expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/setting-device/getAll'),
      expect.stringContaining('/station-config'),
    ]);
  });

  it('returns no lanes when the Settings API has no saved configuration', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: null }) });

    await expect(fetchSystemSettings('token')).resolves.toMatchObject({ devices: [] });
  });

  it('stores station identity in the dedicated 3D station endpoint', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { code: 'S01' } }) });
    await saveStation('token', { code: ' S01 ', name: ' Main ', ip: ' 10.0.0.2 ' });
    expect(global.fetch.mock.calls[0][0]).toContain('/station-config');
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ code: 'S01', name: 'Main', ip: '10.0.0.2' }) });
  });

  it('loads the station identity independently for the application header', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ data: { code: '28', name: 'Main' } }) });

    await expect(fetchStationConfig('token')).resolves.toMatchObject({ code: '28', name: 'Main' });
    expect(global.fetch.mock.calls[0][0]).toContain('/station-config');
    expect(global.fetch.mock.calls[0][1]).toMatchObject({ method: 'GET', cache: 'no-store' });
  });

  it('accepts the configured device shape and rejects invalid ports', () => {
    expect(validateDevice(validDevice)).toBe('');
    expect(validateDevice({ ...validDevice, sensorPort: 70000 })).toMatch(/65535/);
  });

  it('prevents duplicate lane numbers and duplicate sensor endpoints', () => {
    const duplicateLane = [validDevice, { ...validDevice, lane: 2 }];
    duplicateLane[1].lane = 1;
    expect(validateDevices(duplicateLane, 1)).toMatch(/Lane 1/);
    const duplicateSensor = [validDevice, { ...validDevice, lane: 2 }];
    expect(validateDevices(duplicateSensor, 1)).toContain('Lane');
  });

  it('waits until PM2 exposes a different API runtime instance', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { startedAt: '2026-08-04T10:00:00.000Z', pid: 100 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { startedAt: '2026-08-04T10:00:02.000Z', pid: 101 } }) });

    await expect(restartApi('token', { initialDelayMs: 0, pollIntervalMs: 0, timeoutMs: 100 })).resolves.toMatchObject({ pid: 101 });
    expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/setting-device/runtime'),
      expect.stringContaining('/setting-device/restart'),
      expect.stringContaining('/setting-device/runtime'),
    ]);
  });

  it('shows the restart action only for administrator token claims', () => {
    const token = (payload) => `header.${btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')}.signature`;

    expect(canRestartApi(token({ username: 'admin', permission: 'user' }))).toBe(true);
    expect(canRestartApi(token({ username: 'operator', permission: 'administrator' }))).toBe(true);
    expect(canRestartApi(token({ username: 'operator', permission: 'user' }))).toBe(false);
  });
});
