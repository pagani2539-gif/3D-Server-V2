export const LPR_STATUS = Object.freeze({
  COMPLETE: 'complete',
  INCOMPLETE: 'incomplete',
  NOT_READ: 'notRead',
});

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function classifyLprStatus(item = {}) {
  const hasImage = hasValue(item.pathImage);
  const hasPlate = hasValue(item.license_plate);
  const hasProvince = hasValue(item.province);
  if (hasImage && hasPlate && hasProvince) return LPR_STATUS.COMPLETE;
  if (hasPlate || hasProvince) return LPR_STATUS.INCOMPLETE;
  return LPR_STATUS.NOT_READ;
}

export function classifyTransactionStatus(item = {}) {
  const hasPcd = hasValue(item.pathPCD) || hasValue(item.pathPCDImage);
  const hasLpr = hasValue(item.pathImage);
  const hasOcr = hasValue(item.license_plate);
  return hasPcd && hasLpr && hasOcr ? 'complete' : 'needs_review';
}

export function percentage(value, total) {
  const numericValue = Number(value) || 0;
  const numericTotal = Number(total) || 0;
  return numericTotal > 0 ? Math.round((numericValue / numericTotal) * 100) : 0;
}

export function reportSummaryInvariantIssues(summary = {}) {
  const total = Math.max(0, Number(summary.total || 0));
  const issues = [];
  const lpr = summary.lpr || {};
  const lprTotal = Number(lpr.complete || 0) + Number(lpr.incomplete || 0) + Number(lpr.notRead || 0);
  if (lprTotal !== total) issues.push('lpr_partition');
  if (Array.isArray(summary.daily)) {
    const dailyTotal = summary.daily.reduce((sum, item) => sum + Number(item.count || 0), 0);
    if (dailyTotal !== total) issues.push('daily_total');
  }
  if (Array.isArray(summary.lanes)) {
    const laneTotal = summary.lanes.reduce((sum, item) => sum + Number(item.count || 0), 0);
    if (laneTotal !== total) issues.push('lane_total');
  }
  return issues;
}

export function bangkokDateParts(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).reduce((result, item) => ({ ...result, [item.type]: item.value }), {});
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
  };
}
