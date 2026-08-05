const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';

export const REFERENCE_SYSTEM_CONFIG = {
  station: { code: '28', name: 'สถานีตรวจสอบน้ำหนักย่อย Sc 3467' },
  ocrServer: 'http://localhost:5000/plateDetect',
  devices: [
    { lane: 1, sensorServer: '10.1.28.103', sensorPort: 12876, cameraServer: 'http://10.1.28.91/scapture', overviewEnabled: true, overviewCameraServer: 'http://10.1.28.93/snap.jpg?jpegSize=L', overviewSnapshotDelayMs: 0, pcdServer: 'http://10.1.28.103/file_pcd_download.php', class_id: ['4', '5', '6', '7', '8', '9'], detailed_class_code: [], expected_direction: '' },
    { lane: 2, sensorServer: '10.1.28.105', sensorPort: 12876, cameraServer: 'http://10.1.28.92/scapture', overviewEnabled: true, overviewCameraServer: 'http://10.1.28.94/snap.jpg?jpegSize=L', overviewSnapshotDelayMs: 0, pcdServer: 'http://10.1.28.105/file_pcd_download.php', class_id: ['4', '5', '6', '7', '8', '9'], detailed_class_code: [], expected_direction: '' },
  ],
};

function headers(token) {
  return { 'Content-Type': 'application/json', Authorization: token ? `Bearer ${token}` : '' };
}

export function canRestartApi(token) {
  try {
    const encoded = String(token || '').replace(/^Bearer\s+/i, '').split('.')[1];
    if (!encoded || typeof globalThis.atob !== 'function') return false;
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(encoded.length / 4) * 4, '=');
    const payload = JSON.parse(decodeURIComponent(Array.from(globalThis.atob(normalized), (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join('')));
    const username = String(payload.username || '').trim().toLowerCase();
    const permission = String(payload.permission || '').trim().toLowerCase();
    return username === 'admin' || ['admin', 'administrator', 'superadmin'].includes(permission);
  } catch (_error) {
    return false;
  }
}

async function request(path, options, token) {
  const response = await fetch(`${API_URL}${path}`, { ...options, headers: { ...headers(token), ...(options?.headers || {}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || `Request failed (${response.status})`);
  return payload?.data;
}

export async function fetchSystemSettings(token, signal) {
  const [devices, central, station] = await Promise.all([
    request('/setting-device/getAll', { method: 'GET', signal }, token),
    request('/setting-third-party/getByType?type=central', { method: 'GET', signal }, token),
    request('/parking/get-first', { method: 'GET', signal }, token),
  ]);
  return {
    devices: Array.isArray(devices) && devices.length ? devices : REFERENCE_SYSTEM_CONFIG.devices,
    central: Array.isArray(central) && central.length ? central[0] : null,
    station: station || null,
  };
}

function normalizeConfiguredLanes(devices) {
  return [...new Set(devices.map((device) => Number(device?.lane)).filter((lane) => Number.isInteger(lane) && lane > 0))]
    .sort((left, right) => left - right);
}

export async function fetchConfiguredLanes(token, signal) {
  try {
    const devices = await request('/setting-device/getAll', { method: 'GET', signal }, token);
    const source = Array.isArray(devices) && devices.length ? devices : REFERENCE_SYSTEM_CONFIG.devices;
    return normalizeConfiguredLanes(source);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return normalizeConfiguredLanes(REFERENCE_SYSTEM_CONFIG.devices);
  }
}

export function validateDevice(device) {
  if (!Number.isInteger(Number(device.lane)) || Number(device.lane) < 1) return 'Lane ต้องเป็นตัวเลขตั้งแต่ 1 ขึ้นไป';
  if (!String(device.sensorServer || '').trim()) return 'กรุณาระบุ Sensor IP';
  const port = Number(device.sensorPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return 'Sensor Port ต้องอยู่ระหว่าง 1–65535';
  for (const [label, value] of [['Camera URL', device.cameraServer], ['PCD URL', device.pcdServer]]) {
    try { new URL(value); } catch (_) { return `${label} ไม่ถูกต้อง`; }
  }
  if (device.overviewEnabled) {
    try { new URL(device.overviewCameraServer); } catch (_) { return 'Overview Camera URL ไม่ถูกต้อง'; }
  }
  const delay = Number(device.overviewSnapshotDelayMs || 0);
  if (!Number.isFinite(delay) || delay < 0 || delay > 10000) return 'Overview Snapshot Delay ต้องอยู่ระหว่าง 0–10000 ms';
  return '';
}

export function validateDevices(devices, currentIndex) {
  const current = devices[currentIndex];
  const error = validateDevice(current);
  if (error) return error;
  if (devices.some((item, index) => index !== currentIndex && Number(item.lane) === Number(current.lane))) return `Lane ${current.lane} มีอยู่แล้ว`;
  if (devices.some((item, index) => index !== currentIndex && String(item.sensorServer).trim() === String(current.sensorServer).trim() && Number(item.sensorPort) === Number(current.sensorPort))) return 'Sensor IP และ Port นี้ถูกใช้โดย Lane อื่นแล้ว';
  return '';
}

export async function saveDevice(token, device) {
  const body = {
    ...(device._id ? { id: device._id } : {}),
    lane: Number(device.lane), sensorServer: String(device.sensorServer).trim(), sensorPort: Number(device.sensorPort),
    cameraServer: String(device.cameraServer).trim(), pcdServer: String(device.pcdServer).trim(),
    overviewEnabled: Boolean(device.overviewEnabled), overviewCameraServer: String(device.overviewCameraServer || '').trim(), overviewSnapshotDelayMs: Number(device.overviewSnapshotDelayMs || 0),
    class_id: Array.isArray(device.class_id) ? device.class_id : [],
    detailed_class_code: Array.isArray(device.detailed_class_code) ? device.detailed_class_code : [],
    expected_direction: String(device.expected_direction || '').trim().toUpperCase(),
  };
  return request('/setting-device/' + (device._id ? 'update' : 'add'), { method: device._id ? 'POST' : 'PUT', body: JSON.stringify(body) }, token);
}

async function fetchApiRuntime(token) {
  return request('/setting-device/runtime', { method: 'GET', cache: 'no-store' }, token);
}

const wait = (durationMs) => new Promise((resolve) => setTimeout(resolve, durationMs));

export async function restartApi(token, { initialDelayMs = 1500, pollIntervalMs = 1000, timeoutMs = 45000 } = {}) {
  const previousRuntime = await fetchApiRuntime(token);
  await request('/setting-device/restart', { method: 'GET', cache: 'no-store' }, token);
  await wait(Math.max(0, initialDelayMs));
  const deadline = Date.now() + Math.max(1, timeoutMs);
  let lastError;

  while (Date.now() <= deadline) {
    try {
      const currentRuntime = await fetchApiRuntime(token);
      const restarted = currentRuntime
        && previousRuntime
        && (String(currentRuntime.startedAt) !== String(previousRuntime.startedAt) || Number(currentRuntime.pid) !== Number(previousRuntime.pid));
      if (restarted) return currentRuntime;
    } catch (error) {
      lastError = error;
    }
    await wait(Math.max(0, pollIntervalMs));
  }

  throw new Error(lastError?.message || 'API restart timeout');
}

export async function removeDevice(token, id) {
  return request(`/setting-device/remove?id=${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
}

export async function saveStation(token, station) {
  if (!station?._id) throw new Error('ไม่พบข้อมูลสถานีในฐานข้อมูล');
  if (!String(station.code || '').trim()) throw new Error('กรุณาระบุรหัสสถานี');
  if (!String(station.name || '').trim()) throw new Error('กรุณาระบุชื่อสถานี');
  const body = {
    _id: station._id, code: String(station.code).trim(), name: String(station.name).trim(), ip: String(station.ip || '').trim(),
    status: station.status !== false, proviceCode: station.proviceCode || '', empty: Number(station.empty || 0),
    parking: Number(station.parking || 0), reserve: Number(station.reserve || 0), disconnect: Number(station.disconnect || 0),
  };
  return request('/parking/update', { method: 'POST', body: JSON.stringify(body) }, token);
}

export async function saveCentral(token, central) {
  const url = String(central.url || '').trim();
  try { new URL(url); } catch (_) { throw new Error('WIM / Central URL ไม่ถูกต้อง'); }
  const body = { ...(central._id ? { id: central._id } : {}), type: 'central', name: central.name || 'central-1', url, username: central.username || '' };
  if (!central._id || central.password) body.password = central.password || '';
  return request('/setting-third-party/' + (central._id ? 'update' : 'add'), { method: central._id ? 'POST' : 'PUT', body: JSON.stringify(body) }, token);
}
