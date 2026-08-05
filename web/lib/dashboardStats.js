function timestampOf(item) {
  const value = new Date(item.timestamp || item.stamp || 0).getTime();
  return Number.isFinite(value) ? value : 0;
}

function laneOf(item) {
  const lane = item.lane;
  return lane === undefined || lane === null || lane === '' ? 'ไม่ระบุ' : String(lane);
}

function isComplete(item) {
  return Boolean((item.pathPCD || item.pathPCDImage) && item.pathImage && item.license_plate);
}

function isLprRead(item) {
  return Boolean(item.pathImage && item.license_plate && item.province);
}

function percentage(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

export function buildDashboardStats(transactions = [], now = new Date()) {
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, count: 0 }));
  const laneMap = new Map();
  const typeMap = new Map();
  let complete = 0;
  let speedTotal = 0;
  let speedCount = 0;
  let missingLpr = 0;
  let missingOverview = 0;
  let missingPcd = 0;
  let missingOcr = 0;
  let missingProvince = 0;
  let lprRead = 0;
  let needsReview = 0;

  const nowStamp = new Date(now).getTime();
  const currentWindowStart = nowStamp - (60 * 60 * 1000);
  const previousWindowStart = nowStamp - (2 * 60 * 60 * 1000);
  let recentCount = 0;
  let previousHourCount = 0;

  transactions.forEach((item) => {
    const stamp = timestampOf(item);
    if (stamp) {
      hourly[new Date(stamp).getHours()].count += 1;
      if (stamp >= currentWindowStart && stamp <= nowStamp) recentCount += 1;
      if (stamp >= previousWindowStart && stamp < currentWindowStart) previousHourCount += 1;
    }
    const lane = laneOf(item);
    const laneStats = laneMap.get(lane) || { lane, count: 0, recentCount: 0, complete: 0, lprRead: 0, speedTotal: 0, speedCount: 0, latest: 0 };
    laneStats.count += 1;
    laneStats.latest = Math.max(laneStats.latest, stamp);
    if (stamp >= currentWindowStart && stamp <= nowStamp) laneStats.recentCount += 1;
    if (isComplete(item)) { complete += 1; laneStats.complete += 1; }
    if (isLprRead(item)) { lprRead += 1; laneStats.lprRead += 1; }
    const speed = Number(item.speed);
    if (Number.isFinite(speed) && speed >= 0) {
      speedTotal += speed; speedCount += 1; laneStats.speedTotal += speed; laneStats.speedCount += 1;
    }
    laneMap.set(lane, laneStats);
    const type = item.typeCar === undefined || item.typeCar === null || item.typeCar === '' ? 'ไม่ระบุ' : String(item.typeCar);
    typeMap.set(type, (typeMap.get(type) || 0) + 1);
    const overviewExpected = item.overviewExpected !== false;
    if (!item.pathImage) missingLpr += 1;
    if (overviewExpected && !item.pathOverviewImage) missingOverview += 1;
    if (!item.pathPCD && !item.pathPCDImage) missingPcd += 1;
    if (!item.license_plate) missingOcr += 1;
    if (!item.province) missingProvince += 1;
    if (!item.pathImage || (overviewExpected && !item.pathOverviewImage) || (!item.pathPCD && !item.pathPCDImage) || !item.license_plate || !item.province) needsReview += 1;
  });

  const lanes = [...laneMap.values()].map((lane) => ({
    ...lane,
    averageSpeed: lane.speedCount ? lane.speedTotal / lane.speedCount : null,
    completeness: percentage(lane.complete, lane.count),
    lprReadRate: percentage(lane.lprRead, lane.count),
  })).sort((a, b) => a.lane.localeCompare(b.lane, 'th', { numeric: true }));
  const vehicleTypes = [...typeMap.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
  const peak = hourly.reduce((best, item) => item.count > best.count ? item : best, hourly[0]);
  const trendPercent = previousHourCount ? Math.round(((recentCount - previousHourCount) / previousHourCount) * 100) : null;
  return {
    total: transactions.length,
    complete,
    incomplete: transactions.length - complete,
    completeness: percentage(complete, transactions.length),
    averageSpeed: speedCount ? speedTotal / speedCount : null,
    traffic: { recentCount, previousHourCount, trendPercent },
    comparison: { yesterday: null, sevenDayAverage: null, todayVsYesterdayPercent: null, todayVsSevenDayPercent: null },
    hourly,
    peak,
    lanes,
    activeLaneCount: lanes.filter((lane) => lane.count > 0).length,
    configuredLaneCount: null,
    vehicleTypes,
    quality: {
      missingLpr,
      missingOverview,
      missingPcd,
      missingOcr,
      missingProvince,
      lprRead,
      lprReadRate: percentage(lprRead, transactions.length),
      needsReview,
      needsReviewRate: percentage(needsReview, transactions.length),
    },
  };
}
