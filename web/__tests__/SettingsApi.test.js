import { canRestartApi, REFERENCE_SYSTEM_CONFIG, restartApi, validateDevice, validateDevices } from '../lib/settingsApi';

describe('system configuration reference and validation', () => {
  it('contains the actual two-lane station reference', () => {
    expect(REFERENCE_SYSTEM_CONFIG.station.code).toBe('28');
    expect(REFERENCE_SYSTEM_CONFIG.devices).toEqual(expect.arrayContaining([
      expect.objectContaining({ lane: 1, sensorServer: '10.1.28.103', sensorPort: 12876 }),
      expect.objectContaining({ lane: 2, sensorServer: '10.1.28.105', sensorPort: 12876 }),
    ]));
    expect(REFERENCE_SYSTEM_CONFIG.devices[0].overviewCameraServer).toBe('http://10.1.28.93/snap.jpg?jpegSize=L');
    expect(REFERENCE_SYSTEM_CONFIG.devices[1].overviewCameraServer).toBe('http://10.1.28.94/snap.jpg?jpegSize=L');
  });

  it('accepts the current device configuration and rejects invalid ports', () => {
    expect(validateDevice(REFERENCE_SYSTEM_CONFIG.devices[0])).toBe('');
    expect(validateDevice({ ...REFERENCE_SYSTEM_CONFIG.devices[0], sensorPort: 70000 })).toMatch(/1–65535/);
  });

  it('prevents duplicate lane numbers and duplicate sensor endpoints', () => {
    const duplicateLane = [REFERENCE_SYSTEM_CONFIG.devices[0], { ...REFERENCE_SYSTEM_CONFIG.devices[1], lane: 1 }];
    expect(validateDevices(duplicateLane, 1)).toMatch(/Lane 1/);
    const duplicateSensor = [REFERENCE_SYSTEM_CONFIG.devices[0], { ...REFERENCE_SYSTEM_CONFIG.devices[1], sensorServer: '10.1.28.103', sensorPort: 12876 }];
    expect(validateDevices(duplicateSensor, 1)).toMatch(/ถูกใช้โดย Lane อื่น/);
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
