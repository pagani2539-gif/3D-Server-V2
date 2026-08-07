/*
 * Read-only 3D Sensor/P​​CD correlation investigator.
 *
 * This script is intentionally outside the production service. It captures
 * raw Sensor XML and verifies whether file_pcd_download.php returns a PCD
 * whose internal Main trs_id matches the transit id from transit_end.
 *
 * Node.js 24 built-ins only. No credentials are stored in this file.
 */

const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');

const config = {
  sensorHost: process.env.SENSOR_HOST || '192.168.121.103',
  sensorPort: Number(process.env.SENSOR_PORT || 12876),
  pcdUrl: process.env.PCD_URL || 'http://192.168.121.103/file_pcd_download.php',
  transitLogUrl: process.env.TRANSIT_LOG_URL || 'http://192.168.121.103/js/data/ajax_get_data_transits.php',
  pcdUser: process.env.PCD_USER || '',
  pcdPassword: process.env.PCD_PASSWORD || '',
  durationMs: Number(process.env.DURATION_SEC || 45) * 1000,
  retryCount: Number(process.env.PCD_RETRIES || 15),
  retryDelayMs: Number(process.env.PCD_RETRY_DELAY_MS || 2000),
  savePcdResponses: process.env.SAVE_PCD_RESPONSES === '1',
  sensorTimeOffset: process.env.SENSOR_TIME_OFFSET || '+07:00',
};

const runId = new Date().toISOString().replace(/[.:]/g, '-');
const logDir = path.resolve(process.env.LOG_DIR || path.join('runtime-logs', `sensor-pcd-correlation-${runId}`));

const files = {
  events: path.join(logDir, 'events.jsonl'),
  correlations: path.join(logDir, 'pcd-correlations.jsonl'),
  connection: path.join(logDir, 'connection.jsonl'),
  summary: path.join(logDir, 'summary.json'),
  transitLinks: path.join(logDir, 'transit-links.jsonl'),
};

let stats = {
  runId,
  startedAt: new Date().toISOString(),
  sensor: `${config.sensorHost}:${config.sensorPort}`,
  pcdUrl: config.pcdUrl,
  events: 0,
  transitBegin: 0,
  transitEnd: 0,
  transitDiscard: 0,
  pcdAttempts: 0,
  pcdMatches: 0,
  pcdMismatches: 0,
  pcdNoAuth: 0,
  pcdErrors: 0,
  transitLogChecks: 0,
  transitLogReadySignals: 0,
  sourceClockSamples: [],
};

let sessionCookie = '';
let queue = Promise.resolve();

async function appendJsonLine(file, value) {
  await fsp.appendFile(file, `${JSON.stringify(value)}\n`, 'utf8');
}

function now() {
  return new Date().toISOString();
}

function parseAttributes(text) {
  const attributes = {};
  const pattern = /([:\w-]+)="([^"]*)"/g;
  let match;
  while ((match = pattern.exec(text))) attributes[match[1]] = match[2];
  return attributes;
}

function parseSensorXml(rawXml) {
  const sensorMatch = rawXml.match(/<sensor\b([^>]*)>([\s\S]*?)<\/sensor>/i);
  if (!sensorMatch) return { name: 'unknown', attributes: {}, sensorAttributes: {}, rawXml };

  const childMatch = sensorMatch[2].match(/<([\w-]+)\b([^>]*?)(?:\/?>)/i);
  const sensorAttributes = parseAttributes(sensorMatch[1]);
  if (!childMatch) return { name: 'unknown', attributes: {}, sensorAttributes, rawXml };

  return {
    name: childMatch[1],
    attributes: parseAttributes(childMatch[2]),
    sensorAttributes,
    rawXml,
  };
}

function sourceTimeMs(value) {
  if (!value) return null;
  const normalized = /Z$|[+-]\d\d:\d\d$/.test(value) ? value : `${value}${config.sensorTimeOffset}`;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function eventRecord(parsed, receivedAt) {
  const sourceTime = parsed.attributes.time_iso_ms || parsed.attributes.time_iso || null;
  const sourceTimeValue = sourceTimeMs(sourceTime);
  const receivedTimeValue = Date.parse(receivedAt);
  const sourceClockOffsetMs = sourceTimeValue == null ? null : receivedTimeValue - sourceTimeValue;

  if (sourceClockOffsetMs != null && stats.sourceClockSamples.length < 100) {
    stats.sourceClockSamples.push({
      name: parsed.name,
      id: parsed.attributes.id || null,
      sourceTime,
      receivedAt,
      sourceClockOffsetMs,
    });
  }

  return {
    kind: 'sensor_event',
    receivedAt,
    sensor: parsed.sensorAttributes,
    event: parsed.name,
    attributes: parsed.attributes,
    sourceClockOffsetMs,
    rawXml: parsed.rawXml,
  };
}

function pcdHeader(bytes) {
  const text = Buffer.from(bytes).subarray(0, Math.min(bytes.byteLength, 128 * 1024)).toString('ascii');
  const value = (pattern) => {
    const match = text.match(pattern);
    return match ? match[1] : null;
  };

  return {
    trsId: value(/\[trs_id:([^\]]+)\]/i),
    pcdName: value(/\[pcd_name:([^\]]+)\]/i),
    begin: value(/\[begin:([^\]]+)\]/i),
    points: value(/^POINTS\s+(\d+)/mi),
    frameInfo: value(/# FrameInfo\s+([^\r\n]+)/i),
    firstHeader: text.split(/\r?\n/).slice(0, 16).join(' | '),
  };
}

function getCookie(headers) {
  const values = typeof headers.getSetCookie === 'function'
    ? headers.getSetCookie()
    : [headers.get('set-cookie') || ''];
  const cookie = values.map((value) => value.match(/PHPSESSID=[^;]+/i)?.[0]).find(Boolean);
  return cookie || '';
}

async function login() {
  if (!config.pcdUser || !config.pcdPassword) {
    throw new Error('PCD_USER and PCD_PASSWORD are required; credentials are not read from source files.');
  }

  const loginUrl = new URL('/login.php', config.pcdUrl);
  const body = new URLSearchParams({
    action: 'check',
    user_name: config.pcdUser,
    password: config.pcdPassword,
  });
  const response = await fetch(loginUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  sessionCookie = getCookie(response.headers);
  await appendJsonLine(files.connection, {
    kind: 'pcd_login',
    at: now(),
    status: response.status,
    redirect: response.headers.get('location'),
    sessionEstablished: Boolean(sessionCookie),
  });
  if (response.status < 300 || response.status >= 400 || !sessionCookie) {
    throw new Error(`PCD login failed with HTTP ${response.status}`);
  }
}

async function fetchPcd(event, attempt) {
  const startedAt = now();
  const requestUrl = new URL(config.pcdUrl);
  requestUrl.searchParams.set('id', event.attributes.id);
  const responseRecord = {
    kind: 'pcd_attempt',
    at: startedAt,
    eventId: event.attributes.id,
    eventTime: event.attributes.time_iso_ms || event.attributes.time_iso || null,
    attempt,
    requestUrl: requestUrl.toString(),
  };

  try {
    const response = await fetch(requestUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: sessionCookie ? { cookie: sessionCookie } : {},
    });
    const bytes = Buffer.from(await response.arrayBuffer());
    const header = pcdHeader(bytes);
    const bodyText = bytes.subarray(0, Math.min(bytes.length, 128 * 1024)).toString('ascii');
    const bodyLooksLikePcd = Boolean(header.trsId)
      && /(?:^|\r?\n)DATA\s+ascii\b/i.test(bodyText)
      && !/login\.php|file is unavailable|transit id not found/i.test(bodyText.slice(0, 512));
    const digest = crypto.createHash('sha256').update(bytes).digest('hex');
    const contentDisposition = response.headers.get('content-disposition');
    const match = header.trsId != null && String(header.trsId) === String(event.attributes.id);
    const transitLog = await fetchTransitLinks(event.attributes.id);

    Object.assign(responseRecord, {
      finishedAt: now(),
      status: response.status,
      contentType: response.headers.get('content-type'),
      contentLength: bytes.length,
      contentDisposition,
      sha256: digest,
      pcdHeader: header,
      bodyLooksLikePcd,
      transitLog,
      match,
    });

    if (bodyLooksLikePcd && match) stats.pcdMatches += 1;
    else if (bodyLooksLikePcd) stats.pcdMismatches += 1;
    else if (response.status === 302 || response.status === 301 || response.status === 303 || /login\.php/i.test(response.headers.get('location') || '')) stats.pcdNoAuth += 1;
    else if (response.status >= 400) stats.pcdErrors += 1;
    else stats.pcdErrors += 1;

    if (config.savePcdResponses && bodyLooksLikePcd && bytes.length) {
      const responseDir = path.join(logDir, 'pcd-responses', String(event.attributes.id));
      await fsp.mkdir(responseDir, { recursive: true });
      await fsp.writeFile(path.join(responseDir, `attempt-${String(attempt).padStart(2, '0')}.pcd`), bytes);
    }
  } catch (error) {
    stats.pcdErrors += 1;
    Object.assign(responseRecord, {
      finishedAt: now(),
      error: error.message,
    });
  }

  stats.pcdAttempts += 1;
  await appendJsonLine(files.correlations, responseRecord);
  console.log(JSON.stringify(responseRecord));
  return responseRecord;
}

async function fetchTransitLinks(targetId) {
  const fields = new URLSearchParams({
    id: '1',
    trs_field_1: 'Id',
    trs_field_2: 'Date',
    trs_field_3: 'Time',
    trs_field_4: 'Class_name',
    trs_field_5: 'Speed',
    trs_field_6: 'Length',
    trs_field_7: 'Height',
    trs_count: '20',
  });
  const url = `${config.transitLogUrl}?${fields.toString()}`;
  const result = {
    checkedAt: now(),
    targetId: String(targetId),
    url,
    httpStatus: null,
    has3dLink: false,
    linkedIds: [],
    error: null,
  };

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      headers: sessionCookie ? { cookie: sessionCookie } : {},
    });
    result.httpStatus = response.status;
    const payload = await response.text();
    const html = response.headers.get('content-type')?.includes('application/json')
      ? JSON.parse(payload)
      : payload;
    result.linkedIds = [...new Set(
      [...String(html).matchAll(/file_pcd_download\.php\?id=(\d+)/g)].map((match) => match[1]),
    )];
    result.has3dLink = result.linkedIds.includes(String(targetId));
    stats.transitLogChecks += 1;
    if (result.has3dLink) stats.transitLogReadySignals += 1;
  } catch (error) {
    result.error = error.message;
  }

  await appendJsonLine(files.transitLinks, result);
  return result;
}

async function correlatePcd(event) {
  const attempts = [];
  for (let attempt = 1; attempt <= config.retryCount; attempt += 1) {
    const result = await fetchPcd(event, attempt);
    attempts.push(result);
    if (result.match) return { outcome: 'MATCH', attempts };
    if (attempt < config.retryCount) await new Promise((resolve) => setTimeout(resolve, config.retryDelayMs));
  }
  return {
    outcome: attempts.some((item) => item.bodyLooksLikePcd) ? 'MISMATCH_TIMEOUT' : 'NO_PCD_TIMEOUT',
    attempts,
  };
}

async function handleXml(rawXml) {
  const receivedAt = now();
  const parsed = parseSensorXml(rawXml);
  const record = eventRecord(parsed, receivedAt);
  stats.events += 1;
  if (parsed.name === 'transit_begin') stats.transitBegin += 1;
  if (parsed.name === 'transit_end') stats.transitEnd += 1;
  if (parsed.name === 'transit_discard') stats.transitDiscard += 1;
  await appendJsonLine(files.events, record);
  console.log(JSON.stringify({ event: parsed.name, id: parsed.attributes.id || null, receivedAt }));

  if (parsed.name === 'transit_end' && parsed.attributes.id) {
    queue = queue.then(async () => {
      const correlation = await correlatePcd(record);
      await appendJsonLine(files.correlations, {
        kind: 'pcd_correlation_summary',
        at: now(),
        eventId: record.attributes.id,
        outcome: correlation.outcome,
        attempts: correlation.attempts.length,
      });
    });
  }
}

async function main() {
  await fsp.mkdir(logDir, { recursive: true });
  await appendJsonLine(files.connection, {
    kind: 'run_start',
    at: stats.startedAt,
    sensor: stats.sensor,
    pcdUrl: stats.pcdUrl,
    transitLogUrl: config.transitLogUrl,
    durationMs: config.durationMs,
    retryCount: config.retryCount,
    retryDelayMs: config.retryDelayMs,
    savePcdResponses: config.savePcdResponses,
  });
  if (config.retryCount > 0) {
    await login();
  } else {
    await appendJsonLine(files.connection, {
      kind: 'pcd_login_skipped',
      at: now(),
      reason: 'raw_only_capture',
    });
  }

  await new Promise((resolve) => {
    const socket = net.createConnection({ host: config.sensorHost, port: config.sensorPort });
    let buffer = '';
    const deadline = setTimeout(() => {
      socket.end();
      resolve();
    }, config.durationMs);

    socket.on('connect', async () => {
      await appendJsonLine(files.connection, { kind: 'tcp_connect', at: now(), sensor: stats.sensor });
      console.log(`[tcp_connect] ${stats.sensor}`);
    });
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let endIndex;
      while ((endIndex = buffer.indexOf('</sensor>')) >= 0) {
        const closingEnd = endIndex + '</sensor>'.length;
        const startIndex = buffer.indexOf('<sensor');
        if (startIndex < 0 || startIndex > endIndex) {
          buffer = buffer.slice(closingEnd);
          continue;
        }
        const rawXml = buffer.slice(startIndex, closingEnd);
        buffer = buffer.slice(closingEnd);
        handleXml(rawXml).catch(async (error) => {
          await appendJsonLine(files.connection, { kind: 'event_processing_error', at: now(), error: error.message });
        });
      }
    });
    socket.on('error', async (error) => {
      await appendJsonLine(files.connection, { kind: 'tcp_error', at: now(), error: error.message });
    });
    socket.on('close', async () => {
      clearTimeout(deadline);
      await appendJsonLine(files.connection, { kind: 'tcp_close', at: now() });
      resolve();
    });
  });

  await queue;
  stats.finishedAt = now();
  stats.logDir = logDir;
  await fsp.writeFile(files.summary, `${JSON.stringify(stats, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify({ kind: 'run_complete', summary: files.summary, stats }));
}

main().catch(async (error) => {
  stats.finishedAt = now();
  stats.fatalError = error.message;
  try {
    await fsp.mkdir(logDir, { recursive: true });
    await fsp.writeFile(files.summary, `${JSON.stringify(stats, null, 2)}\n`, 'utf8');
  } catch (_) {
    // Preserve the original error for the process caller.
  }
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
