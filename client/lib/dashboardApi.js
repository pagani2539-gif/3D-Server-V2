function formatDateTime(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function todayWindow() {
  const now = new Date();
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const stop = new Date(now); stop.setHours(23, 59, 0, 0);
  return { startDate: formatDateTime(start), stopDate: formatDateTime(stop) };
}

export function dateInputWindow(startDate, stopDate) {
  const start = startDate ? new Date(`${startDate}T00:00:00`) : new Date();
  const stop = stopDate ? new Date(`${stopDate}T23:59:00`) : new Date();
  return { startDate: formatDateTime(start), stopDate: formatDateTime(stop) };
}

function getStoredToken() {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem('3d-scanner-token') || window.sessionStorage.getItem('3d-scanner-token') || '';
}

export async function fetchDashboardData(token = getStoredToken(), signal) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const windowRange = todayWindow();
  const response = await fetch(`${apiUrl}/api/vehicle/getPerVehicleByDateTime`, {
    method: 'POST', headers, body: JSON.stringify(windowRange), signal,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Dashboard request failed');
  const transactions = Array.isArray(payload?.data) ? payload.data : [];
  const stations = [...new Set(transactions.map((item) => item.stationId || item.station).filter(Boolean))];
  const lanes = [...new Set(transactions.map((item) => item.lane).filter((lane) => lane !== undefined && lane !== null))];
  const alerts = transactions.filter((item) => !item.pathPCD || !item.pathImage || !item.license_plate).length;
  return { transactions, stations, lanes, alerts, refreshedAt: new Date() };
}

export async function fetchTransactions({ token = getStoredToken(), startDate, stopDate, lane = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = { ...dateInputWindow(startDate, stopDate) };
  if (lane) query.lane = Number(lane);
  const response = await fetch(`${apiUrl}/report-3d/transaction`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Transaction request failed');
  return Array.isArray(payload?.data) ? payload.data : [];
}

export function resolveAssetPath(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';
  return `${apiUrl}/${String(path).replace(/^\/+/, '')}`;
}

export function normalizeTransaction(item) {
  const dimensions = [item.long, item.width, item.hight].map((value) => Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '—');
  return {
    id: item._id || item.id_vehicle || `${item.station || 'station'}-${item.timestamp || item.stamp}`,
    plate: item.license_plate || '—',
    lane: item.lane || '—',
    station: item.station || item.stationId || '—',
    type: item.typeCar || '—',
    dimensions: dimensions.join(' × '),
    timestamp: item.timestamp || item.stamp || null,
    hasPcd: Boolean(item.pathPCD || item.pathPCDImage),
    hasLpr: Boolean(item.pathImage),
  };
}
