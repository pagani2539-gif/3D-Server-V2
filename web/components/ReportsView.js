import { useEffect, useMemo, useState } from 'react';
import { classifyLprTransaction, createStatisticsSnapshot, exportReportTransactions, fetchReportSummary, fetchStatisticsOverview, normalizeTransaction, readReportFilters, searchReportTransactions, writeStatisticsFilters } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import DailyTrendChart from './DailyTrendChart';
import { formatDateTime, formatNumber, useLanguage } from '../lib/i18n';
import HourlyTrendChart from './HourlyTrendChart';
import AppIcon from './AppIcon';
import { DesignButton, DesignField, MetricCard, PageHeader, StateMessage } from './DesignSystemPrimitives';
import { splitDimensions } from './TransactionDetailDialog';
import { useBodyScrollLock } from '../lib/bodyScrollLock';
import StatisticsScope from './StatisticsScope';
import PrintReportChrome from './PrintReportChrome';
import { bangkokDateParts } from '../lib/reportMetrics';
import styles from '../styles/WorkspaceViews.module.css';

const STATUS_META = {
  complete: { color: 'var(--ds-color-status-success)', background: 'var(--ds-color-status-success-bg)' },
  incomplete: { color: 'var(--ds-color-status-warning)', background: 'var(--ds-color-status-warning-bg)' },
  notRead: { color: 'var(--ds-color-status-error)', background: 'var(--ds-color-status-error-bg)' },
};

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function percent(value, total) { return total ? `${(value / total * 100).toFixed(2)}%` : '0.00%'; }
function rate(value, total) { return total ? Math.round(value / total * 100) : 0; }

export function buildLprSummary(items, lang = 'en') {
  const rows = items.map((item) => ({ ...normalizeTransaction(item, lang), raw: item, lprStatus: classifyLprTransaction(item) }));
  const counts = rows.reduce((result, row) => ({ ...result, [row.lprStatus]: result[row.lprStatus] + 1 }), { complete: 0, incomplete: 0, notRead: 0 });
  const lanes = new Map();
  const hours = new Map();
  const daily = new Map();
  rows.forEach((row) => {
    const lane = String(row.lane);
    const local = row.timestamp ? bangkokDateParts(row.timestamp) : null;
    const hour = local ? local.hour : null;
    lanes.set(lane, { total: (lanes.get(lane)?.total || 0) + 1, [row.lprStatus]: (lanes.get(lane)?.[row.lprStatus] || 0) + 1 });
    if (hour !== null && !Number.isNaN(hour)) {
      hours.set(hour, { total: (hours.get(hour)?.total || 0) + 1, [row.lprStatus]: (hours.get(hour)?.[row.lprStatus] || 0) + 1 });
    }
    if (local) {
      const key = local.date;
      daily.set(key, { total: (daily.get(key)?.total || 0) + 1, [row.lprStatus]: (daily.get(key)?.[row.lprStatus] || 0) + 1 });
    }
  });
  return {
    rows,
    counts,
    lanes: [...lanes.entries()].sort((a, b) => b[1].total - a[1].total).map(([lane, values], index) => [lane, { ...values, successRate: rate(values.complete || 0, values.total), incompleteRate: rate(values.incomplete || 0, values.total), notReadRate: rate(values.notRead || 0, values.total), rank: index + 1 }]),
    hours: [...hours.entries()].sort((a, b) => a[0] - b[0]),
    daily: [...daily.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, values]) => ({ date, count: values.total, lprComplete: values.complete || 0, lprIncomplete: values.incomplete || 0, lprNotRead: values.notRead || 0, successRate: values.total ? Math.round((values.complete || 0) / values.total * 100) : 0 })),
  };
}

export default function ReportsView({ token, transactionRevision = 0, mode = 'lpr' }) {
  const { t, lang } = useLanguage();
  const isLprReport = mode === 'lpr';
  const [range, setRange] = useState(() => readReportFilters({ startDate: localDate(0), startTime: '00:00', stopDate: localDate(0), stopTime: '23:59', lane: '', plate: '', province: '', typeCar: '', detailedClassCode: '', dataStatus: '' }));
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [state, setState] = useState({ loading: true, error: '', items: [], serverSummary: null, asOf: '', statisticsSource: null, table: { page: 1, pageSize: 50, total: 0, totalPages: 0 } });
  const [statusFilter, setStatusFilter] = useState('all');
  const [qualityFilter, setQualityFilter] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  const clientSummary = useMemo(() => buildLprSummary(state.items, lang), [state.items, lang]);
  const summary = useMemo(() => {
    if (!state.serverSummary) return clientSummary;
    const lanes = (state.serverSummary.lanes || []).map((item, index) => {
      const total = Number(item.count || 0);
      const complete = Number(item.lprComplete || 0);
      const incomplete = Number(item.lprIncomplete || 0);
      const notRead = Number(item.lprNotRead || 0);
      return [String(item.lane), {
        total,
        complete,
        incomplete,
        notRead,
        successRate: item.lprSuccessRate === undefined || item.lprSuccessRate === null ? rate(complete, total) : Number(item.lprSuccessRate),
        incompleteRate: rate(incomplete, total),
        notReadRate: item.lprNotReadRate === undefined || item.lprNotReadRate === null ? rate(notRead, total) : Number(item.lprNotReadRate),
        rank: Number(item.rank || index + 1),
      }];
    });
    const hours = (state.serverSummary.hourly || []).filter((item) => Number(item.count || 0) > 0).map((item) => [Number(item.hour), {
      total: Number(item.count || 0),
      complete: Number(item.lprComplete || 0),
      incomplete: Number(item.lprIncomplete || 0),
      notRead: Number(item.lprNotRead || 0),
      successRate: Number(item.successRate || 0),
    }]);
    const daily = Array.isArray(state.serverSummary.daily)
      ? state.serverSummary.daily
      : (range.startDate === range.stopDate && state.serverSummary.total ? [{
        date: range.startDate,
        count: Number(state.serverSummary.total || 0),
        lprComplete: Number(state.serverSummary.lpr?.complete || 0),
        lprIncomplete: Number(state.serverSummary.lpr?.incomplete || 0),
        lprNotRead: Number(state.serverSummary.lpr?.notRead || 0),
        successRate: Number(state.serverSummary.lpr?.successRate || 0),
      }] : []);
    return { ...clientSummary, lanes, hours, daily, peak: state.serverSummary.peak || null, counts: {
      complete: Number(state.serverSummary.lpr?.complete || 0),
      incomplete: Number(state.serverSummary.lpr?.incomplete || 0),
      notRead: Number(state.serverSummary.lpr?.notRead || 0),
    } };
  }, [clientSummary, state.serverSummary, range.startDate, range.stopDate]);
  const systemCounts = summary.counts || { complete: 0, incomplete: 0, notRead: 0 };
  const reportedTotal = systemCounts.complete + systemCounts.incomplete + systemCounts.notRead;
  const visibleRows = statusFilter === 'all' ? summary.rows : summary.rows.filter((row) => row.lprStatus === statusFilter);
  const tableTotal = state.table.total || visibleRows.length;
  const qualityItems = [
    ['missingLpr', 'missing_lpr', t('overview.missingLpr')],
    ['missingPcd', 'missing_pcd', t('overview.missingPcd')],
    ['missingOverview', 'missing_overview', t('overview.missingOverview')],
    ['missingOcr', 'missing_ocr', t('overview.missingOcr')],
    ['missingProvince', 'missing_province', t('overview.missingProvince')],
  ];
  const statusMeta = {
    complete: { ...STATUS_META.complete, label: t('reports.readComplete') },
    incomplete: { ...STATUS_META.incomplete, label: t('reports.readIncomplete') },
    notRead: { ...STATUS_META.notRead, label: t('reports.readNot') },
  };
  const donutTotal = reportedTotal || 1;
  const donutStyle = { background: `conic-gradient(var(--ds-color-status-success) 0 ${systemCounts.complete / donutTotal * 100}%, var(--ds-color-status-warning) ${systemCounts.complete / donutTotal * 100}% ${(systemCounts.complete + systemCounts.incomplete) / donutTotal * 100}%, var(--ds-color-status-error) ${(systemCounts.complete + systemCounts.incomplete) / donutTotal * 100}% 100%)` };
  const peak = summary.peak || summary.hours.reduce((best, [hour, values]) => values.total > best.count ? { hour, count: values.total, successRate: values.successRate || (values.total ? Math.round((values.complete || 0) / values.total * 100) : 0) } : best, { hour: null, count: 0, successRate: 0 });
  const busiestLane = summary.lanes.reduce((best, item) => !best || item[1].total > best[1].total ? item : best, null);
  const riskLane = summary.lanes.reduce((worst, item) => !worst || item[1].notReadRate > worst[1].notReadRate ? item : worst, null);
  const dailyTotal = summary.daily.reduce((total, item) => total + Number(item.count || 0), 0);
  const insights = [
    peak.count ? { tone: 'blue', label: t('overview.peakPeriod'), value: `${String(peak.hour).padStart(2, '0')}:00`, detail: `${formatNumber(peak.count, lang)} ${t('overview.vehicles')} · ${peak.successRate}% ${t('overview.lprReadRate')}` } : null,
    busiestLane ? { tone: 'green', label: t('reports.laneComparison'), value: `Lane ${busiestLane[0]}`, detail: `${formatNumber(busiestLane[1].total, lang)} ${t('overview.vehicles')} · ${busiestLane[1].successRate || 0}% ${t('overview.lprReadRate')}` } : null,
    riskLane && riskLane[1].notReadRate ? { tone: 'red', label: t('overview.needsReview'), value: `Lane ${riskLane[0]}`, detail: `${riskLane[1].notReadRate}% ${statusMeta.notRead.label}` } : null,
  ].filter(Boolean);

  function backendStatus(value) {
    return value === 'complete' ? 'lpr_complete' : value === 'incomplete' ? 'lpr_incomplete' : value === 'notRead' ? 'lpr_not_read' : '';
  }

  async function loadReport(page = 1, nextStatus = statusFilter, nextQuality = qualityFilter, nextRange = range) {
    if (!nextRange.startDate || !nextRange.stopDate || !nextRange.startTime || !nextRange.stopTime) {
      setState((current) => ({ ...current, error: t('reports.invalidRange') }));
      return;
    }
    if (`${nextRange.startDate}T${nextRange.startTime}` > `${nextRange.stopDate}T${nextRange.stopTime}`) {
      setState((current) => ({ ...current, error: t('reports.endBeforeStart') }));
      return;
    }
    const asOf = createStatisticsSnapshot();
    writeStatisticsFilters(nextRange, { report: 'lpr' });
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const canUseComposite = nextStatus === 'all' && !nextQuality && !nextRange.dataStatus && !nextRange.plate && !nextRange.province;
      const [tableResult, serverSummary] = await Promise.all([
        // Do not fall back to the legacy unbounded endpoint here. If the
        // paginated query fails, show the error and let the user retry rather
        // than loading every transaction in a long date range again.
        searchReportTransactions({ token, ...nextRange, page, pageSize: 50, status: nextQuality, lprStatus: backendStatus(nextStatus), transactionStatus: nextRange.dataStatus, asOf }),
        (canUseComposite
          ? fetchStatisticsOverview({ token, ...nextRange, asOf }).then((statistics) => statistics ? ({ ...statistics.report, statisticsSource: statistics.source, statisticsAsOf: statistics.asOf }) : null)
          : fetchReportSummary({ token, ...nextRange, status: nextQuality, lprStatus: backendStatus(nextStatus), transactionStatus: nextRange.dataStatus, asOf }))
          .catch(() => null),
      ]);
      let items = tableResult.items || [];
      setState({ loading: false, error: '', items, serverSummary, asOf: serverSummary?.statisticsAsOf || asOf, statisticsSource: serverSummary?.statisticsSource || { mode: 'raw', fallbackReason: canUseComposite ? 'composite-unavailable' : 'filtered-report' }, table: {
        page: tableResult.page || page,
        pageSize: tableResult.pageSize || 50,
        total: Number(tableResult.total || 0),
        totalPages: Number(tableResult.totalPages || 0),
      } });
    } catch (error) {
      if (error.name !== 'AbortError') setState((current) => ({ ...current, loading: false, error: t('common.dataError') }));
    }
  }

  function handleStatusChange(nextStatus) {
    setStatusFilter(nextStatus);
    setQualityFilter('');
    loadReport(1, nextStatus, '');
  }

  function handleQualityChange(nextQuality) {
    setQualityFilter(nextQuality);
    setStatusFilter('all');
    loadReport(1, 'all', nextQuality);
  }

  function clearReportFilters() {
    const nextRange = { ...range, lane: '', plate: '', province: '', typeCar: '', detailedClassCode: '', dataStatus: '' };
    setRange(nextRange);
    setStatusFilter('all');
    setQualityFilter('');
    loadReport(1, 'all', '', nextRange);
  }

  function handlePageChange(nextPage) {
    if (nextPage < 1 || (state.table.totalPages && nextPage > state.table.totalPages)) return;
    loadReport(nextPage, statusFilter);
  }

  useEffect(() => { loadReport(); }, [transactionRevision]);
  useBodyScrollLock(Boolean(selectedImage || selectedTransaction));

  useEffect(() => {
    if (!selectedImage && !selectedTransaction) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      if (selectedImage) setSelectedImage(null);
      else setSelectedTransaction(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedImage, selectedTransaction]);

  async function handleExport() {
    setExporting(true);
    try {
      if (isLprReport) {
        const csv = [
          ['Metric', 'Value'],
          ['Start date', range.startDate],
          ['Stop date', range.stopDate],
          ['Lane', range.lane || 'all'],
          ['System detected', state.serverSummary?.total ?? 0],
          ['System complete', systemCounts.complete],
          ['System incomplete', systemCounts.incomplete],
          ['System not read', systemCounts.notRead],
          ['System total', reportedTotal],
        ].map((columns) => columns.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `lpr-summary-${range.startDate}-${range.stopDate}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }
      const result = await exportReportTransactions({ token, ...range, status: qualityFilter, lprStatus: backendStatus(statusFilter), transactionStatus: range.dataStatus, asOf: state.asOf });
      const rows = result.items.map((item) => {
        const row = normalizeTransaction(item, lang);
        return [formatDateTime(new Date(row.timestamp), lang), row.lane, row.plate, row.province, classifyLprTransaction(item), row.type, row.speed, row.dimensions, row.id];
      });
      const csv = [['Date/time', 'Lane', 'Plate', 'Province', 'LPR status', 'Vehicle type', 'Speed', 'Dimensions (m)', 'Transaction ID'], ...rows]
        .map((columns) => columns.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `3d-report-${range.startDate}-${range.stopDate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setState((current) => ({ ...current, error: error.message || t('common.dataError') }));
    } finally {
      setExporting(false);
    }
  }

  return <section className={styles.page} data-print-document={isLprReport ? 'lpr-quality' : 'transaction-quality'} data-print-orientation="landscape">
    <PageHeader
      className={styles.pageHeader}
      eyebrow={isLprReport ? t('reports.eyebrow') : t('overview.qualityLabel')}
      title={isLprReport ? t('reports.title') : t('transactions.reportTitle')}
      subtitle={isLprReport ? t('reports.subtitle') : t('transactions.caption')}
      actions={<>
        <DesignButton variant="primary" icon="download" onClick={handleExport} disabled={exporting} aria-busy={exporting}>{exporting ? t('reports.exporting') : t('reports.export')}</DesignButton>
        <DesignButton icon="print" onClick={() => window.print()}>{t('reports.print')}</DesignButton>
      </>}
    />
    <PrintReportChrome code={isLprReport ? 'RPT-3D-LPR' : 'RPT-3D-QUALITY'} eyebrow={isLprReport ? t('reports.eyebrow') : t('overview.qualityLabel')} title={isLprReport ? t('reports.title') : t('transactions.reportTitle')} subtitle={isLprReport ? t('reports.subtitle') : t('transactions.caption')} agency={t('brand.department')} system={t('brand.system')}
      meta={[
        { label: t('reports.selectedRange'), value: `${range.startDate} ${range.startTime} - ${range.stopDate} ${range.stopTime}` },
        { label: t('reports.lane'), value: range.lane || t('reports.allLanes') },
        { label: t('reports.records'), value: formatNumber(reportedTotal, lang) },
      ]}
      legend={[{ tone: 'success', label: statusMeta.complete.label }, { tone: 'warning', label: statusMeta.incomplete.label }, { tone: 'error', label: statusMeta.notRead.label }]}/>
    <StatisticsScope asOf={state.asOf} granularity={range.startDate === range.stopDate ? 'hour' : 'day'} source={state.statisticsSource} />

    <div className={styles.filters}>
      <DesignField label={t('reports.startDate')}><input type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.startTime')}><input type="time" value={range.startTime} onChange={(event) => setRange({ ...range, startTime: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopDate')}><input type="date" value={range.stopDate} onChange={(event) => setRange({ ...range, stopDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopTime')}><input type="time" value={range.stopTime} onChange={(event) => setRange({ ...range, stopTime: event.target.value })}/></DesignField>
       <DesignField label={t('reports.lane')}><select value={range.lane} onChange={(event) => setRange({ ...range, lane: event.target.value })}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{lane}</option>)}</select></DesignField>
      {!isLprReport && <DesignField label={t('reports.plate')}><input value={range.plate} placeholder={t('reports.plate')} onChange={(event) => setRange({ ...range, plate: event.target.value })}/></DesignField>}
      {!isLprReport && <DesignField label={t('reports.province')}><input value={range.province} placeholder={t('reports.province')} onChange={(event) => setRange({ ...range, province: event.target.value })}/></DesignField>}
      {!isLprReport && <DesignField label={t('overview.vehicleClass')}><select value={range.typeCar} onChange={(event) => setRange({ ...range, typeCar: event.target.value })}><option value="">{t('common.all')}</option>{Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>{t('overview.vehicleClass')} {index + 1}</option>)}</select></DesignField>}
      {!isLprReport && <DesignField label={t('common.status')}><select value={range.dataStatus} onChange={(event) => setRange({ ...range, dataStatus: event.target.value })}><option value="">{t('common.all')}</option><option value="complete">{t('transactions.complete')}</option><option value="needs_review">{t('transactions.needsReview')}</option></select></DesignField>}
      <DesignButton variant="primary" icon="search" onClick={() => loadReport(1)} disabled={state.loading} aria-busy={state.loading}>{state.loading ? t('common.loading') : t('common.search')}</DesignButton>
      {!isLprReport && <DesignButton icon="clear" onClick={clearReportFilters}>{t('common.clearFilters')}</DesignButton>}
    </div>

    {state.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={loadReport} disabled={state.loading} aria-busy={state.loading}>{state.loading ? t('common.loading') : t('common.retry')}</DesignButton>}>{state.error}</StateMessage>}
    <div className={styles.metrics}>
      <MetricCard icon="database" label={t('reports.systemDetected')} value={formatNumber(state.serverSummary?.total ?? summary.rows.length, lang)} meta={t('reports.selectedRange')} />
      <MetricCard icon="circleCheck" tone="success" label={statusMeta.complete.label} value={formatNumber(systemCounts.complete, lang)} meta={percent(systemCounts.complete, reportedTotal)} />
      <MetricCard icon="alertTriangle" tone="warning" label={statusMeta.incomplete.label} value={formatNumber(systemCounts.incomplete, lang)} meta={percent(systemCounts.incomplete, reportedTotal)} />
      <MetricCard icon="circleX" tone="error" label={statusMeta.notRead.label} value={formatNumber(systemCounts.notRead, lang)} meta={percent(systemCounts.notRead, reportedTotal)} />
    </div>

    <div className={styles.reportGrid}>
      <article className={`${styles.card} ${styles.qualityCard}`}>
        <div className={styles.cardHeader}><div><span>{t('reports.readingQuality')}</span><h2>{t('reports.ratio')}</h2></div><strong>{formatNumber(reportedTotal, lang)} {t('reports.records')}</strong></div>
        <div className={styles.qualityChart}>
          <div className={styles.qualityVisual}>
            <div className={styles.donut} style={donutStyle}><div><strong>{reportedTotal ? percent(systemCounts.complete, reportedTotal) : '0%'}</strong><span>{statusMeta.complete.label}</span></div></div>
            <div className={styles.qualityScale}><span>0%</span><span>{t('reports.ratio')}</span><span>100%</span></div>
            <div className={styles.qualityTrack}><b style={{ width: `${systemCounts.complete / donutTotal * 100}%`, background: STATUS_META.complete.color }}/><b style={{ width: `${systemCounts.incomplete / donutTotal * 100}%`, background: STATUS_META.incomplete.color }}/><b style={{ width: `${systemCounts.notRead / donutTotal * 100}%`, background: STATUS_META.notRead.color }}/></div>
          </div>
          <div className={styles.legend}>{Object.keys(statusMeta).map((key) => <button type="button" key={key} disabled={isLprReport} onClick={() => { if (!isLprReport) handleStatusChange(statusFilter === key ? 'all' : key); }}><AppIcon name={key === 'complete' ? 'circleCheck' : key === 'incomplete' ? 'alertTriangle' : 'circleX'} size={15}/><i style={{ background: statusMeta[key].color }}/><span>{statusMeta[key].label}</span><strong>{formatNumber(systemCounts[key], lang)}</strong><small>{percent(systemCounts[key], reportedTotal)}</small></button>)}</div>
        </div>
      </article>
      <article className={styles.card}>
        <div className={styles.cardHeader}><div><span>{t('reports.insights')}</span><h2>{t('reports.byTime')}</h2></div><strong>{t('reports.selectedRange')}</strong></div>
        <div className={styles.insightList}>{insights.length ? insights.map((item) => <div className={`${styles.insightItem} ${styles[`insight${item.tone}`]}`} key={`${item.label}-${item.value}`}><i /><div><span>{item.label}</span><strong>{item.value}</strong><small>{item.detail}</small></div></div>) : <div className={styles.empty}>{t('reports.noRangeData')}</div>}</div>
      </article>
    </div>

    <div className={styles.reportGrid}>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('reports.dailyTrend')}</span><h2>{t('reports.byTime')}</h2></div><strong>{formatNumber(dailyTotal, lang)} {t('reports.records')}</strong></div><DailyTrendChart items={summary.daily || []} ariaLabel={t('reports.byTime')} emptyLabel={t('reports.noRangeData')} labels={{ complete: t('reports.readComplete'), incomplete: t('reports.readIncomplete'), notRead: t('reports.readNot') }} /></article>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('reports.hourlyTrend')}</span><h2>{t('reports.byTime')}</h2></div></div>{summary.hours.length ? <HourlyTrendChart items={summary.hours.map(([hour, values]) => ({ hour, count: values.total, lprComplete: values.complete, lprIncomplete: values.incomplete, lprNotRead: values.notRead, successRate: values.successRate }))} mode="lpr" ariaLabel={t('reports.byTime')} labels={{ complete: t('transactions.complete'), incomplete: t('transactions.incomplete'), notRead: t('reports.readNot') }} /> : <div className={styles.empty}>{t('reports.noRangeData')}</div>}</article>
    </div>

    <article className={`${styles.card} ${styles.laneSummaryCard}`}><div className={styles.cardHeader}><div><span>{t('reports.laneComparison')}</span><h2>{t('reports.compareByLane')}</h2></div><strong>{summary.lanes.length} {t('reports.laneCount')}</strong></div><div className={styles.laneSummaryTable}>{summary.lanes.length ? summary.lanes.map(([lane, values]) => { const total = values.total || 0; const completeWidth = total ? values.complete / total * 100 : 0; const incompleteWidth = total ? values.incomplete / total * 100 : 0; const notReadWidth = total ? values.notRead / total * 100 : 0; return <div className={styles.laneSummaryRow} key={lane}><div className={styles.laneSummaryIdentity}><b>#{values.rank || '—'}</b><strong>{t('common.lane')} {lane}</strong><small>{formatNumber(values.total, lang)} {t('overview.vehicles')}</small></div><div className={styles.laneSummaryRate}><strong>{values.successRate || 0}%</strong><span>{t('reports.readComplete')}</span><small>{formatNumber(values.complete || 0, lang)} {t('reports.records')}</small></div><div className={styles.laneSummaryIncomplete}><strong>{values.incompleteRate || 0}%</strong><span>{t('reports.readIncomplete')}</span><small>{formatNumber(values.incomplete || 0, lang)} {t('reports.records')}</small></div><div className={styles.laneSummaryIssue}><strong>{values.notReadRate || 0}%</strong><span>{statusMeta.notRead.label}</span><small>{formatNumber(values.notRead || 0, lang)} {t('reports.records')}</small></div><div className={styles.laneSummaryMeter} role="img" aria-label={`${t('common.lane')} ${lane}: ${values.successRate || 0}% ${t('reports.readComplete')}, ${values.incompleteRate || 0}% ${t('reports.readIncomplete')}, ${values.notReadRate || 0}% ${statusMeta.notRead.label}`}><i className={styles.laneMeterComplete} style={{ width: `${completeWidth}%` }} title={`${t('reports.readComplete')}: ${values.successRate || 0}%`} /><i className={styles.laneMeterIncomplete} style={{ width: `${incompleteWidth}%` }} title={`${t('reports.readIncomplete')}: ${values.incompleteRate || 0}%`} /><i className={styles.laneMeterNotRead} style={{ width: `${notReadWidth}%` }} title={`${statusMeta.notRead.label}: ${values.notReadRate || 0}%`} /></div></div>; }) : <div className={styles.empty}>{t('reports.noRangeData')}</div>}</div></article>

    {!isLprReport && state.serverSummary && <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('overview.qualityLabel')}</span><h2>{t('overview.dataQuality')}</h2></div><strong>{formatNumber(state.serverSummary.transaction?.needsReview || 0, lang)} {t('overview.recordsNeedReview')}</strong></div><div className={styles.qualityRows}>{qualityItems.map(([key, issueStatus, label]) => { const count = Number(state.serverSummary.quality?.[key] || 0); const total = Number(state.serverSummary.total || 0); const icon = key === 'missingLpr' ? 'lpr' : key === 'missingOverview' ? 'camera' : key === 'missingPcd' ? 'pointCloud' : key === 'missingOcr' ? 'ocr' : 'globe'; return <button type="button" className={`${styles.qualityRow} ${qualityFilter === issueStatus ? styles.qualityRowActive : ''}`} key={key} onClick={() => handleQualityChange(qualityFilter === issueStatus ? '' : issueStatus)}><AppIcon name={icon} size={15}/><span>{label}</span><i><b style={{ width: `${total ? Math.min(100, count / total * 100) : 0}%` }}/></i><strong>{formatNumber(count, lang)}</strong></button>; })}</div></article>}

    {!isLprReport && <article className={styles.card}>
      <div className={styles.cardHeader}><div><span>{t('reports.transactionDetail')}</span><h2>{t('reports.transactionDetail')} ({formatNumber(tableTotal, lang)})</h2></div><div className={styles.tableFilters}><select className={styles.inlineSelect} value={statusFilter} onChange={(event) => handleStatusChange(event.target.value)}><option value="all">{t('reports.allResults')}</option>{Object.keys(statusMeta).map((key) => <option key={key} value={key}>{statusMeta[key].label}</option>)}</select>{qualityFilter && <button type="button" className={styles.filterChip} onClick={() => handleQualityChange('')}><AppIcon name="close" size={14}/>{t('overview.dataQuality')}</button>}</div></div>
      <div className={styles.tableWrap}><table><thead><tr><th>{t('reports.dateTime')}</th><th>{t('reports.lane')}</th><th>{t('reports.plate')}</th><th>{t('reports.province')}</th><th>{t('reports.result')}</th><th>{t('reports.image')}</th></tr></thead><tbody>{state.loading ? <tr><td colSpan="6" className={styles.empty}>{t('reports.loading')}</td></tr> : visibleRows.map((row) => { const imageUrl = row.lprCropImage || row.lprImage; return <tr key={row.id} className={styles.clickableRow} tabIndex="0" onClick={() => setSelectedTransaction(row.raw)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedTransaction(row.raw); } }}><td>{formatDateTime(row.timestamp, lang)}</td><td>{row.lane}</td><td><strong>{row.plate}</strong></td><td>{row.province}</td><td><span className={styles.statusBadge} style={{ color: statusMeta[row.lprStatus].color, background: statusMeta[row.lprStatus].background }}>{statusMeta[row.lprStatus].label}</span></td><td>{imageUrl ? <button type="button" className={styles.imageButton} onClick={(event) => { event.stopPropagation(); setSelectedImage({ url: imageUrl, alt: `${t('reports.plateImage')} ${row.plate}` }); }} aria-label={`${t('reports.openPlateImage')} ${row.plate}`}><img className={styles.imageThumbnail} src={imageUrl} alt={`${t('reports.plateImage')} ${row.plate}`} /><AppIcon name="zoomIn" size={15}/></button> : '—'}</td></tr>; })}{!state.loading && !visibleRows.length && <tr><td colSpan="6" className={styles.empty}>{t('reports.noRangeData')}</td></tr>}</tbody></table></div>
      <div className={styles.pagination}><span>{formatNumber(tableTotal, lang)} {t('reports.records')}</span><div><button type="button" disabled={state.loading || state.table.page <= 1} onClick={() => handlePageChange(state.table.page - 1)}><AppIcon name="chevronLeft" size={15}/>{t('common.previous')}</button><strong>{state.table.page} / {state.table.totalPages || 1}</strong><button type="button" disabled={state.loading || !state.table.totalPages || state.table.page >= state.table.totalPages} onClick={() => handlePageChange(state.table.page + 1)}>{t('common.next')}<AppIcon name="chevronRight" size={15}/></button></div></div>
    </article>}
    {selectedImage && <div className={styles.imageDialog} role="dialog" aria-modal="true" aria-label={t('reports.plateImage')} onMouseDown={() => setSelectedImage(null)}><div className={styles.imageDialogPanel} onMouseDown={(event) => event.stopPropagation()}><button type="button" className={styles.imageDialogClose} onClick={() => setSelectedImage(null)} aria-label={t('reports.closeImage')}><AppIcon name="close" size={18}/></button><img className={styles.imageFull} src={selectedImage.url} alt={selectedImage.alt} /><span>{t('reports.closeHint')}</span></div></div>}
    {!isLprReport && selectedTransaction && (() => { const detail = normalizeTransaction(selectedTransaction, lang); const detailDimensions = splitDimensions(detail.dimensions); const evidence = [[t('live.lprSource'), detail.lprImage], [t('live.ocrCrop'), detail.lprCropImage], [t('live.overview'), detail.overviewImage], [t('live.pointCloud'), detail.pcdImage]]; return <div className={styles.detailBackdrop} role="dialog" aria-modal="true" aria-label={t('transactions.detail')} onMouseDown={() => setSelectedTransaction(null)}><aside className={styles.detailDrawer} onMouseDown={(event) => event.stopPropagation()}><div className={styles.detailHeader}><div><span>{t('transactions.detailEyebrow')}</span><h2>{detail.plate}</h2></div><button type="button" className={styles.detailClose} onClick={() => setSelectedTransaction(null)} aria-label={t('transactions.closeDetail')}><AppIcon name="close" size={18}/></button></div><div className={styles.detailBody}><div className={styles.detailGrid}><div><span>{t('reports.dateTime')}</span><strong>{formatDateTime(detail.timestamp, lang)}</strong></div><div><span>{t('transactions.lane')}</span><strong>{detail.lane}</strong></div><div><span>{t('transactions.province')}</span><strong>{detail.province}</strong></div><div><span>{t('transactions.station')}</span><strong>{detail.station}</strong></div><div><span>{t('transactions.type')}</span><strong>{detail.type}</strong></div><div><span>{t('transactions.speed')}</span><strong>{detail.speed}</strong></div><div><span>{t('transactions.dimensions')}</span>{detailDimensions.map((value, index) => <strong key={`${index}-${value}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><AppIcon name={['length', 'width', 'height'][index]} size={14}/><b>{[t('table.length'), t('table.width'), t('table.height')][index]}</b>{value} m</strong>)}</div><div><span>{t('transactions.vehicleId')}</span><strong>{detail.id}</strong></div></div><div className={styles.detailStatus}><span>{t('transactions.health')}</span><strong className={detail.hasPcd && detail.hasLpr && detail.hasOcr ? styles.detailReady : styles.detailReview}>{detail.hasPcd && detail.hasLpr && detail.hasOcr ? t('transactions.ready') : t('transactions.review')}</strong></div><div className={styles.detailMedia}>{evidence.map(([label, url]) => <figure key={label}>{url ? <img src={url} alt={label} /> : <div className={styles.detailNoImage}>{label}</div>}<figcaption>{label}</figcaption></figure>)}</div></div></aside></div>; })()}
  </section>;
}
