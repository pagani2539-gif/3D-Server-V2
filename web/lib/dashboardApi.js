import { classifyLprStatus } from './reportMetrics';
import { getStoredToken, notifyAuthExpired } from './authSession';

function formatDateTime(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function todayInputWindow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const datePart = (type) => parts.find((part) => part.type === type)?.value || '';
  const date = `${datePart('year')}-${datePart('month')}-${datePart('day')}`;
  return { startDate: date, stopDate: date, lane: '' };
}

export function bangkokStartOfDay(date) {
  return new Date(`${date}T00:00:00+07:00`);
}

export function dateInputWindow(startDate, stopDate, startTime = '00:00', stopTime = '23:59') {
  const start = startDate ? new Date(`${startDate}T${startTime || '00:00'}:00`) : new Date();
  const stop = stopDate ? new Date(`${stopDate}T${stopTime || '23:59'}:00`) : new Date();
  return { startDate: formatDateTime(start), stopDate: formatDateTime(stop) };
}

async function authenticatedFetch(url, options) {
  const response = await fetch(url, options);
  if (response.status === 401) notifyAuthExpired();
  return response;
}

export function createStatisticsSnapshot() {
  return new Date().toISOString();
}

export function resolveStatisticsGranularity(startDate, stopDate, requested = 'auto') {
  if (['hour', 'day', 'month'].includes(requested)) return requested;
  const start = new Date(`${startDate}T00:00:00`);
  const stop = new Date(`${stopDate}T00:00:00`);
  const dayCount = Number.isFinite(start.getTime()) && Number.isFinite(stop.getTime())
    ? Math.floor((stop.getTime() - start.getTime()) / 86400000) + 1
    : 1;
  if (dayCount <= 1) return 'hour';
  if (dayCount <= 31) return 'day';
  return 'month';
}

// Date ranges are deliberately kept in component state only. Persisting them
// in the URL made a one-month query run again after every browser refresh,
// including after the calendar day changed.
const STATISTICS_FILTER_KEYS = ['stationId', 'lane', 'plate', 'province', 'typeCar', 'detailedClassCode', 'vehicleClassFilter', 'dataStatus', 'measurementStatus', 'groupBy', 'comparePrevious'];
const NON_PERSISTED_DATE_KEYS = ['startDate', 'startTime', 'stopDate', 'stopTime'];

export function readStatisticsFilters(defaults = {}) {
  if (typeof window === 'undefined') return defaults;
  const params = new URLSearchParams(window.location.search);
  return STATISTICS_FILTER_KEYS.reduce((result, key) => {
    if (!params.has(key)) return result;
    const value = params.get(key);
    if (key === 'comparePrevious') result[key] = value === '1' || value === 'true';
    else result[key] = value || '';
    return result;
  }, { ...defaults });
}

export function readReportFilters(defaults = {}) {
  const filters = { ...readStatisticsFilters(defaults) };
  delete filters.stationId;
  return filters;
}

export function writeStatisticsFilters(filters = {}, { report = '', view = '', replace = true } = {}) {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  if (report) {
    url.searchParams.set('report', report);
    url.searchParams.delete('view');
  } else if (view) {
    url.searchParams.set('view', view);
    url.searchParams.delete('report');
  }
  NON_PERSISTED_DATE_KEYS.forEach((key) => url.searchParams.delete(key));
  STATISTICS_FILTER_KEYS.forEach((key) => {
    const value = filters[key];
    if (value === undefined || value === null || value === '' || value === false || value === 'auto') url.searchParams.delete(key);
    else url.searchParams.set(key, value === true ? '1' : String(value));
  });
  window.history[replace ? 'replaceState' : 'pushState']({}, '', url);
  return url.toString();
}

function applyStatisticsSnapshot(query, asOf) {
  if (asOf) query.asOf = asOf;
  return query;
}

async function attachOverviewImages(transactions, apiUrl, headers, since, signal) {
  try {
    const overviewQuery = new URLSearchParams({ limit: '5000' });
    if (since instanceof Date && !Number.isNaN(since.getTime())) overviewQuery.set('since', since.toISOString());
    const response = await authenticatedFetch(`${apiUrl}/overview-snapshot/latest?${overviewQuery}`, { method: 'GET', headers, signal });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(payload?.data)) return transactions;
    const overviewByTransaction = new Map(payload.data.map((item) => [String(item.transactionId), item.pathOverviewImage]));
    return transactions.map((item) => ({
      ...item,
      pathOverviewImage: overviewByTransaction.get(String(item._id)) || item.pathOverviewImage || '',
    }));
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return transactions;
  }
}

async function fetchOverviewCapabilities(apiUrl, headers, signal) {
  try {
    const response = await authenticatedFetch(`${apiUrl}/overview-snapshot/capabilities`, { method: 'GET', headers, signal });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(payload?.data)) return [];
    return payload.data
      .filter((item) => item?.lane !== undefined && item?.lane !== null)
      .map((item) => ({ lane: String(item.lane), overviewEnabled: Boolean(item.overviewEnabled) }));
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return [];
  }
}

async function fetchOverviewSummary(apiUrl, headers, windowRange, signal) {
  try {
    const response = await authenticatedFetch(`${apiUrl}/api/vehicle/getOverviewSummary`, {
      method: 'POST', headers, body: JSON.stringify(windowRange), signal,
    });
    const payload = await response.json().catch(() => ({}));
    const summary = payload?.data;
    if (!response.ok || !summary || !Array.isArray(summary.hourly) || !Array.isArray(summary.lanes) || !summary.quality) return null;
    return summary;
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return null;
  }
}

function normalizeOverviewDashboardSummary(summary) {
  if (!summary) return null;
  if (!summary.contractVersion) return summary;
  const kpis = summary.kpis || {};
  const complete = kpis.transactionComplete || {};
  const lprRead = kpis.lprReadComplete || {};
  const needsReview = kpis.needsReview || {};
  const quality = summary.quality || {};
  return {
    total: Number(kpis.totalRecords || 0),
    complete: Number(complete.count || 0),
    incomplete: Number(kpis.totalRecords || 0) - Number(complete.count || 0),
    completeness: Number(complete.rate || 0),
    averageSpeed: summary.traffic?.averageSpeed ?? null,
    traffic: kpis.recentTraffic || { recentCount: 0, previousHourCount: 0, trendPercent: null },
    comparison: summary.traffic?.comparison || {},
    hourly: summary.traffic?.hourly || [],
    daily: summary.traffic?.daily || [],
    peak: summary.traffic?.peak || { hour: null, count: 0 },
    lanes: summary.lanes || [],
    activeLaneCount: Number(kpis.activeLaneCount || 0),
    configuredLaneCount: Number(kpis.configuredLaneCount || 0),
    vehicleTypes: summary.vehicleClasses?.items || [],
    quality: {
      ...(quality.issues || {}),
      lprRead: Number(lprRead.count || 0),
      lprReadRate: Number(lprRead.rate || 0),
      needsReview: Number(needsReview.count || quality.totalNeedsReview || 0),
      needsReviewRate: Number(needsReview.rate || quality.totalNeedsReviewRate || 0),
    },
    window: summary.window,
    refreshedAt: summary.freshness?.refreshedAt,
  };
}

async function fetchOverviewDashboardSummary(apiUrl, headers, windowRange, signal) {
  try {
    const response = await authenticatedFetch(`${apiUrl}/api/vehicle/getOverviewDashboardSummary`, {
      method: 'POST', headers, body: JSON.stringify(windowRange), signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok && payload?.data && (payload.data.contractVersion || Array.isArray(payload.data.hourly))) {
      return payload.data;
    }
  } catch (error) {
    if (error.name === 'AbortError') throw error;
  }
  return fetchOverviewSummary(apiUrl, headers, windowRange, signal);
}

async function requestVehicleClassSummary(apiUrl, headers, windowRange, signal) {
  try {
    const response = await authenticatedFetch(`${apiUrl}/report-3d/vehicle-class-summary`, {
      method: 'POST', headers, body: JSON.stringify(windowRange), signal,
    });
    const payload = await response.json().catch(() => ({}));
    const summary = payload?.data;
    if (!response.ok || !summary || !Array.isArray(summary.groups) || !Array.isArray(summary.details)) return null;
    return summary;
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return null;
  }
}

export async function fetchVehicleClassSummary({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', typeCar = '', detailedClassCode = '', asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = applyStatisticsSnapshot({ ...dateInputWindow(startDate, stopDate, startTime, stopTime) }, asOf);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  return requestVehicleClassSummary(apiUrl, headers, query, signal);
}

export async function fetchStatisticsOverview({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', typeCar = '', detailedClassCode = '', groupBy = 'auto', asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const snapshot = asOf || createStatisticsSnapshot();
  const query = applyStatisticsSnapshot({
    ...dateInputWindow(startDate, stopDate, startTime, stopTime),
    groupBy: resolveStatisticsGranularity(startDate, stopDate, groupBy),
  }, snapshot);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  const response = await authenticatedFetch(`${apiUrl}/report-3d/statistics-overview`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Statistics overview request failed');
  return payload?.data || null;
}

export async function fetchDashboardData(token = getStoredToken(), signal, filters = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const defaults = todayInputWindow();
  const selectedFilters = {
    startDate: filters.startDate || defaults.startDate,
    stopDate: filters.stopDate || defaults.stopDate,
    lane: filters.lane === undefined || filters.lane === null ? '' : String(filters.lane),
  };
  const asOf = createStatisticsSnapshot();
  const windowRange = dateInputWindow(selectedFilters.startDate, selectedFilters.stopDate, '00:00', '23:59');
  if (selectedFilters.lane) windowRange.lane = Number(selectedFilters.lane);
  // The legacy dashboard endpoint returns every transaction in the range.
  // Use the paginated report query so a historical range cannot exhaust the
  // browser or Node process during a dashboard refresh.
  const transactionPage = await searchReportTransactions({
    token,
    ...selectedFilters,
    page: 1,
    pageSize: 200,
    asOf,
    signal,
  });
  let transactions = Array.isArray(transactionPage?.items) ? transactionPage.items : [];
  const selectedStart = bangkokStartOfDay(selectedFilters.startDate);
  transactions = await attachOverviewImages(transactions, apiUrl, headers, selectedStart, signal);
  let statisticsOverview = null;
  const [statisticsResult, overviewCapabilities] = await Promise.all([
    fetchStatisticsOverview({ token, ...selectedFilters, startTime: '00:00', stopTime: '23:59', asOf, signal }).catch(() => null),
    fetchOverviewCapabilities(apiUrl, headers, signal),
  ]);
  statisticsOverview = statisticsResult;
  let overviewDashboardSummary = statisticsOverview?.overview || null;
  let vehicleClassSummary = statisticsOverview?.vehicleClasses || null;
  if (!overviewDashboardSummary || !vehicleClassSummary) {
    [overviewDashboardSummary, vehicleClassSummary] = await Promise.all([
      fetchOverviewDashboardSummary(apiUrl, headers, { ...windowRange, asOf }, signal),
      requestVehicleClassSummary(apiUrl, headers, { ...windowRange, asOf }, signal),
    ]);
  }
  const overviewByLane = new Map(overviewCapabilities.map((item) => [item.lane, item.overviewEnabled]));
  transactions = transactions.map((item) => ({
    ...item,
    // Unknown lanes retain the legacy expectation so a capability request
    // failure cannot silently hide a genuinely missing image.
    overviewExpected: overviewByLane.has(String(item.lane)) ? overviewByLane.get(String(item.lane)) : true,
  }));
  const normalizedOverview = normalizeOverviewDashboardSummary(overviewDashboardSummary);
  const stations = [...new Set(transactions.map((item) => item.stationId || item.station).filter(Boolean))];
  const lanes = normalizedOverview?.lanes?.length
    ? normalizedOverview.lanes.map((item) => item.lane)
    : [...new Set(transactions.map((item) => item.lane).filter((lane) => lane !== undefined && lane !== null))];
  const alerts = normalizedOverview?.quality?.needsReview ?? transactions.filter((item) => !item.pathPCD || !item.pathImage || !item.license_plate).length;
  return {
    transactions,
    stations,
    lanes,
    alerts,
    overviewSummary: normalizedOverview,
    overviewDashboardSummary,
    overviewCapabilities,
    vehicleClassSummary,
    measurementSummary: statisticsOverview?.measurements || null,
    statisticsOverview,
    statisticsSource: statisticsOverview?.source || null,
    statisticsAsOf: statisticsOverview?.asOf || asOf,
    refreshedAt: new Date(),
    filters: selectedFilters,
  };
}

export async function fetchSystemHealth({ token = getStoredToken(), signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await authenticatedFetch(`${apiUrl}/system/health`, { method: 'GET', headers, signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'System health request failed');
  return payload?.data || null;
}

async function fetchOperationsResource(path, token, signal) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await authenticatedFetch(`${apiUrl}${path}`, { method: 'GET', headers, signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Operations request failed');
  return payload?.data || null;
}

export function fetchOperationsOverview({ token = getStoredToken(), limit = 100, signal } = {}) {
  return fetchOperationsResource(`/operations/overview?limit=${encodeURIComponent(limit)}`, token, signal);
}

export function fetchSensorAnalytics({ token = getStoredToken(), hours = 24, signal } = {}) {
  return fetchOperationsResource(`/operations/sensor-analytics?hours=${encodeURIComponent(hours)}`, token, signal);
}

export async function fetchTransactions({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', lane = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = { ...dateInputWindow(startDate, stopDate, startTime, stopTime) };
  if (lane) query.lane = Number(lane);
  const response = await authenticatedFetch(`${apiUrl}/report-3d/transaction`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Transaction request failed');
  const transactions = Array.isArray(payload?.data) ? payload.data : [];
  const start = startDate ? new Date(`${startDate}T00:00:00`) : null;
  return attachOverviewImages(transactions, apiUrl, headers, start, signal);
}

export async function fetchReportSummary({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', plate = '', province = '', typeCar = '', detailedClassCode = '', status = '', lprStatus = '', transactionStatus = '', asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = applyStatisticsSnapshot({ ...dateInputWindow(startDate, stopDate, startTime, stopTime) }, asOf);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (plate) query.plate = plate;
  if (province) query.province = province;
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  if (status) query.status = status;
  if (lprStatus) query.lprStatus = lprStatus;
  if (transactionStatus) query.transactionStatus = transactionStatus;
  const response = await authenticatedFetch(`${apiUrl}/report-3d/summary`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Report summary request failed');
  return payload?.data || null;
}

export async function fetchMeasurementStatistics({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', typeCar = '', detailedClassCode = '', measurementStatus = '', groupBy = 'auto', comparePrevious = false, asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = applyStatisticsSnapshot({
    ...dateInputWindow(startDate, stopDate, startTime, stopTime),
    groupBy: resolveStatisticsGranularity(startDate, stopDate, groupBy),
    comparePrevious: Boolean(comparePrevious),
  }, asOf);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  if (measurementStatus) query.measurementStatus = measurementStatus;
  const response = await authenticatedFetch(`${apiUrl}/report-3d/measurement-statistics`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Measurement statistics request failed');
  return payload?.data || null;
}

export async function searchMeasurementTransactions({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', typeCar = '', detailedClassCode = '', measurementStatus = '', page = 1, pageSize = 50, asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = applyStatisticsSnapshot({ ...dateInputWindow(startDate, stopDate, startTime, stopTime), page, pageSize }, asOf);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  if (measurementStatus) query.measurementStatus = measurementStatus;
  const response = await authenticatedFetch(`${apiUrl}/report-3d/measurement-transactions/search`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Measurement transaction search failed');
  return payload?.data || { items: [], page, pageSize, total: 0, totalPages: 0 };
}

export async function searchReportTransactions({ token = getStoredToken(), startDate, stopDate, startTime = '00:00', stopTime = '23:59', stationId = '', lane = '', page = 1, pageSize = 50, status = '', lprStatus = '', transactionStatus = '', search = '', plate = '', province = '', typeCar = '', detailedClassCode = '', asOf = '', signal } = {}) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const query = applyStatisticsSnapshot({ ...dateInputWindow(startDate, stopDate, startTime, stopTime), page, pageSize }, asOf);
  if (stationId) query.stationId = stationId;
  if (lane) query.lane = Number(lane);
  if (status) query.status = status;
  if (lprStatus) query.lprStatus = lprStatus;
  if (transactionStatus) query.transactionStatus = transactionStatus;
  if (search) query.search = search;
  if (plate) query.plate = plate;
  if (province) query.province = province;
  if (typeCar) query.typeCar = typeCar;
  if (detailedClassCode) query.detailedClassCode = detailedClassCode;
  const response = await authenticatedFetch(`${apiUrl}/report-3d/transactions/search`, { method: 'POST', headers, body: JSON.stringify(query), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.description || payload?.message || 'Report transaction search failed');
  return payload?.data || { items: [], page, pageSize, total: 0, totalPages: 0 };
}

export async function exportReportTransactions({ token = getStoredToken(), pageSize = 200, ...filters } = {}) {
  const firstPage = await searchReportTransactions({ token, ...filters, page: 1, pageSize });
  const items = [...(firstPage.items || [])];
  const totalPages = Number(firstPage.totalPages || 0);
  for (let page = 2; page <= totalPages; page += 1) {
    const result = await searchReportTransactions({ token, ...filters, page, pageSize });
    items.push(...(result.items || []));
  }
  return { items, total: Number(firstPage.total || items.length) };
}

export function resolveAssetPath(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
  return `${apiUrl}/${String(path).replace(/^\/+/, '')}`;
}

const vehicleClassTranslations = {
  Coach: 'รถโค้ช',
  'Coach trailer': 'รถโค้ชลากจูง',
  Bus: 'รถโดยสาร',
  'Articulated bus': 'รถโดยสารพ่วง',
  'Double-decker bus': 'รถโดยสารสองชั้น',
  'Bus trailer': 'รถโดยสารลากจูง',
  Truck: 'รถบรรทุก',
  'Truck trailer': 'รถบรรทุกพ่วง',
  Car: 'รถยนต์',
  Van: 'รถตู้',
  Pickup: 'รถกระบะ',
  Motorcycle: 'รถจักรยานยนต์',
};

export function normalizeTransaction(item, lang = 'en') {
  const toMetres = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return '—';
    return (number / 1000).toFixed(2);
  };
  const dimensions = [item.long, item.width, item.hight].map(toMetres);
  const legacyType = item.typeCar === undefined || item.typeCar === null || item.typeCar === '' ? '' : String(item.typeCar);
  const typeName = item.detailedClassName || item.sourceClassName || (legacyType ? `Legacy class ${legacyType}` : '—');
  const typeNameTh = item.detailedClassNameTh || vehicleClassTranslations[typeName] || (legacyType ? `ข้อมูลประเภทรถเดิม ${legacyType}` : typeName);
  return {
    id: item._id || item.id_vehicle || `${item.station || 'station'}-${item.timestamp || item.stamp}`,
    plate: item.license_plate || '—',
    province: item.province || '—',
    lane: item.lane || '—',
    station: item.station || item.stationId || '—',
    type: lang === 'th' ? typeNameTh : typeName,
    typeTh: typeNameTh,
    detailedClassCode: item.detailedClassCode || item.pcdClassCmk || item.sourceClassification || '',
    detailedClassName: item.detailedClassName || '',
    detailedClassNameTh: item.detailedClassNameTh || '',
    legacyType,
    sourceDirection: item.sourceDirection || '',
    pcdDirection: item.pcdDirection || '',
    expectedDirection: item.expectedDirection || '',
    directionStatus: item.directionStatus || '',
    wrongWayCandidate: Boolean(item.wrongWayCandidate),
    gapMs: Number.isFinite(Number(item.gap)) ? Number(item.gap) : null,
    headwayMs: Number.isFinite(Number(item.headway)) ? Number(item.headway) : null,
    occupancyMs: Number.isFinite(Number(item.occupancy)) ? Number(item.occupancy) : null,
    reflectivityIndex: Number.isFinite(Number(item.reflectivityIndex)) ? Number(item.reflectivityIndex) : null,
    sensorPosition: item.sensorPosition || '',
    sensorWrongWay: Boolean(item.sensorWrongWay),
    stopAndGo: Boolean(item.stopAndGo),
    heightAlarm: Boolean(item.heightAlarm),
    axleCount: Number.isFinite(Number(item.axleCount)) ? Number(item.axleCount) : null,
    speed: Number.isFinite(Number(item.speed)) ? `${Number(item.speed)} km/h` : '—',
    dimensions: dimensions.join(' × '),
    timestamp: item.timestamp || item.stamp || null,
    lprImage: resolveAssetPath(item.pathImage),
    lprCropImage: resolveAssetPath(item.pathImageCrop),
    overviewImage: resolveAssetPath(item.pathOverviewImage),
    pcdImage: resolveAssetPath(item.pathPCDImage),
    hasPcd: Boolean(item.pathPCD || item.pathPCDImage),
    hasLpr: Boolean(item.pathImage),
    hasOverview: Boolean(item.pathOverviewImage),
    overviewExpected: item.overviewExpected !== false,
    hasOcr: Boolean(item.license_plate),
    hasProvince: Boolean(item.province),
  };
}

export function classifyLprTransaction(item) {
  return classifyLprStatus(item);
}
