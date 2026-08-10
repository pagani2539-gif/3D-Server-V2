import { useEffect, useMemo, useState } from 'react';
import { createStatisticsSnapshot, fetchMeasurementStatistics, normalizeTransaction, readReportFilters, resolveStatisticsGranularity, searchMeasurementTransactions, writeStatisticsFilters } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatDateTime, formatNumber, useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import ActionFeedback from './ActionFeedback';
import { DesignButton, DesignField, MetricCard, PageHeader, StateMessage } from './DesignSystemPrimitives';
import TransactionDetailDialog, { buildTransactionStages } from './TransactionDetailDialog';
import StatisticsScope from './StatisticsScope';
import PrintReportChrome from './PrintReportChrome';
import styles from '../styles/MeasurementReportView.module.css';

const METRICS = [
  { key: 'length', icon: 'length', unit: 'm' },
  { key: 'width', icon: 'width', unit: 'm' },
  { key: 'height', icon: 'height', unit: 'm' },
  { key: 'speed', icon: 'speed', unit: 'km/h' },
];

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function metricLabel(key, t) {
  return key === 'speed' ? t('measurements.speed') : t(`measurements.${key}`);
}

function formatMetricValue(value, key) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toFixed(key === 'speed' ? 1 : 2);
}

function measurementStatusLabel(status, t) {
  if (status === 'complete') return t('measurements.complete');
  if (status === 'zero') return t('measurements.zero');
  if (status === 'missing') return t('measurements.missing');
  if (status === 'invalid') return t('measurements.invalid');
  return t('common.all');
}

function DistributionChart({ items = [], unit, emptyLabel }) {
  const max = Math.max(1, ...items.map((item) => Number(item.count || 0)));
  if (!items.length) return <div className={styles.empty}>{emptyLabel}</div>;
  const rows = items.map((item, index) => {
      const from = item.from === null || item.from === undefined ? '>' : formatMetricValue(item.from, unit === 'km/h' ? 'speed' : 'length');
      const to = item.to === null || item.to === undefined ? '' : `–${formatMetricValue(item.to, unit === 'km/h' ? 'speed' : 'length')}`;
      return { ...item, key: `${item.from}-${item.to}-${index}`, range: `${from}${to}` };
  });
  return <>
    <div className={styles.distributionChart} role="img" aria-label={`${emptyLabel} (${unit})`}>
    {rows.map((item) => <div className={styles.distributionItem} key={item.key} title={`${item.range} ${unit}: ${item.count}`}>
        <div className={styles.distributionBarArea}><b style={{ height: `${Math.max(item.count ? 5 : 0, Number(item.count || 0) / max * 100)}%` }} /></div>
        <strong>{item.range}</strong>
        <span>{formatNumber(item.count || 0)}</span>
      </div>)}
    </div>
    <table className={styles.visuallyHidden}><caption>{emptyLabel} ({unit})</caption><thead><tr><th>Range</th><th>Count</th></tr></thead><tbody>{rows.map((item) => <tr key={`table-${item.key}`}><td>{item.range} {unit}</td><td>{item.count || 0}</td></tr>)}</tbody></table>
  </>;
}

function TrendChart({ items = [], metric, emptyLabel }) {
  const values = items.map((item) => Number(item.metrics?.[metric]?.average)).filter((value) => Number.isFinite(value));
  const max = Math.max(1, ...values);
  if (!items.length) return <div className={styles.empty}>{emptyLabel}</div>;
  return <>
  <div className={styles.trendChart} role="img" aria-label={emptyLabel}>
    {items.map((item) => {
      const value = Number(item.metrics?.[metric]?.average);
      const height = Number.isFinite(value) ? Math.max(5, value / max * 100) : 0;
      return <div className={styles.trendItem} key={item.bucket} title={`${item.bucket}: ${formatMetricValue(value, metric)}`}>
        <div className={styles.trendBarArea}><b style={{ height: `${height}%` }} /></div>
        <strong>{Number.isFinite(value) ? formatMetricValue(value, metric) : '—'}</strong>
        <span>{String(item.bucket).slice(5)}</span>
      </div>;
    })}
  </div>
  <table className={styles.visuallyHidden}><caption>{emptyLabel}</caption><thead><tr><th>Period</th><th>Average</th><th>Unit</th><th>Samples</th></tr></thead><tbody>{items.map((item) => <tr key={`trend-table-${item.bucket}`}><td>{item.bucket}</td><td>{formatMetricValue(item.metrics?.[metric]?.average, metric)}</td><td>{metricUnit(metric)}</td><td>{item.metrics?.[metric]?.sampleCount || 0}</td></tr>)}</tbody></table>
  </>;
}

function metricUnit(metric) {
  return metric === 'speed' ? 'km/h' : 'm';
}

export default function MeasurementReportView({ token, transactionRevision = 0 }) {
  const { t, lang } = useLanguage();
  const [range, setRange] = useState(() => readReportFilters({ startDate: localDate(0), startTime: '00:00', stopDate: localDate(0), stopTime: '23:59', lane: '', typeCar: '', detailedClassCode: '', measurementStatus: '', groupBy: 'auto', comparePrevious: false }));
  const [metric, setMetric] = useState('length');
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [state, setState] = useState({ loading: true, error: '', summary: null, asOf: '', issues: { items: [], page: 1, pageSize: 25, total: 0, totalPages: 0 } });

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  async function load(nextRange = range, nextPage = 1, snapshotAsOf = '') {
    const asOf = snapshotAsOf || createStatisticsSnapshot();
    writeStatisticsFilters(nextRange, { report: 'measurements' });
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const issueStatus = nextRange.measurementStatus || 'incomplete';
      const [summary, issues] = await Promise.all([
        fetchMeasurementStatistics({ token, ...nextRange, asOf }),
        searchMeasurementTransactions({ token, ...nextRange, measurementStatus: issueStatus, page: nextPage, pageSize: 25, asOf }),
      ]);
      setState({ loading: false, error: '', summary, issues, asOf });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message || t('common.dataError') }));
    }
  }

  useEffect(() => { load(); }, [token, transactionRevision]);

  const summary = state.summary || {};
  const resolvedGranularity = resolveStatisticsGranularity(range.startDate, range.stopDate, range.groupBy);
  const selectedMetric = summary.metrics?.[metric] || {};
  const unit = metricUnit(metric);
  const metricCards = useMemo(() => METRICS.map((item) => ({ ...item, label: metricLabel(item.key, t), value: summary.metrics?.[item.key]?.average })), [summary.metrics, t]);
  const issueTotal = Number(summary.issues?.zero || 0) + Number(summary.issues?.missing || 0) + Number(summary.issues?.invalid || 0);
  const hasIssueFilter = Boolean(range.measurementStatus);

  function updateRange(key, value) {
    setRange((current) => ({ ...current, [key]: value }));
  }

  function downloadCsv(filename, rows) {
    const csv = rows.map((columns) => columns.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportSummaryCsv() {
    const rows = [
      [t('measurements.metric'), t('measurements.average'), t('measurements.minimum'), t('measurements.maximum'), t('measurements.sampleCount'), t('measurements.unit')],
      ...METRICS.map((item) => {
        const data = summary.metrics?.[item.key] || {};
        return [metricLabel(item.key, t), formatMetricValue(data.average, item.key), formatMetricValue(data.min, item.key), formatMetricValue(data.max, item.key), data.sampleCount || 0, metricUnit(item.key)];
      }),
      [],
      [t('measurements.total'), summary.total || 0],
      [t('measurements.complete'), summary.complete || 0],
      [t('measurements.coverage'), `${summary.coverage || 0}%`],
      [t('measurements.zero'), summary.issues?.zero || 0],
      [t('measurements.missing'), summary.issues?.missing || 0],
      [t('measurements.invalid'), summary.issues?.invalid || 0],
    ];
    downloadCsv(`3d-measurement-statistics-${range.startDate}-${range.stopDate}.csv`, rows);
  }

  async function exportIssuesCsv() {
    setExporting(true);
    try {
      const first = await searchMeasurementTransactions({ token, ...range, measurementStatus: range.measurementStatus || 'incomplete', page: 1, pageSize: 200, asOf: state.asOf });
      const items = [...(first.items || [])];
      for (let page = 2; page <= Number(first.totalPages || 0); page += 1) {
        const next = await searchMeasurementTransactions({ token, ...range, measurementStatus: range.measurementStatus || 'incomplete', page, pageSize: 200, asOf: state.asOf });
        items.push(...(next.items || []));
      }
      const rows = [
        [t('reports.dateTime'), t('reports.lane'), t('measurements.class'), `${t('measurements.length')} (m)`, `${t('measurements.width')} (m)`, `${t('measurements.height')} (m)`, `${t('measurements.speed')} (km/h)`, t('measurements.status'), t('transactions.vehicleId')],
        ...items.map((item) => [formatDateTime(new Date(item.timestamp || item.stamp), lang), item.lane || '—', item.detailedClassName || item.typeCar || '—', `${formatMetricValue(Number(item.long) / 1000, 'length')} m`, `${formatMetricValue(Number(item.width) / 1000, 'width')} m`, `${formatMetricValue(Number(item.hight) / 1000, 'height')} m`, `${formatMetricValue(item.speed, 'speed')} km/h`, measurementStatusLabel(item.measurementIssue, t), item._id || item.id_vehicle || '—']),
      ];
      downloadCsv(`3d-measurement-issues-${range.startDate}-${range.stopDate}.csv`, rows);
    } catch (error) {
      setState((current) => ({ ...current, error: error.message || t('common.dataError') }));
    } finally {
      setExporting(false);
    }
  }

  const issueItems = state.issues?.items || [];
  return <section className={styles.page} data-print-document="measurement-statistics" data-print-orientation="landscape">
    <PageHeader className={styles.pageHeader} eyebrow={t('measurements.eyebrow')} title={t('measurements.title')} subtitle={t('measurements.subtitle')} actions={<>
      <DesignButton variant="primary" icon="download" onClick={exportSummaryCsv} disabled={state.loading}>{t('reports.export')}</DesignButton>
      <DesignButton icon="download" onClick={exportIssuesCsv} disabled={state.loading || exporting}>{t('measurements.exportIssues')}</DesignButton>
      <DesignButton icon="print" onClick={() => window.print()}>{t('reports.print')}</DesignButton>
    </>} />
    <PrintReportChrome code="RPT-3D-MEASURE" eyebrow={t('measurements.eyebrow')} title={t('measurements.title')} subtitle={t('measurements.subtitle')} agency={t('brand.department')} system={t('brand.system')}
      meta={[
        { label: t('reports.selectedRange'), value: `${range.startDate} ${range.startTime} - ${range.stopDate} ${range.stopTime}` },
        { label: t('reports.lane'), value: range.lane || t('reports.allLanes') },
        { label: t('measurements.sampleCount'), value: formatNumber(summary.complete || 0, lang) },
      ]}
      legend={[{ tone: 'success', label: t('measurements.complete') }, { tone: 'warning', label: t('measurements.incomplete') }]}/>
    <StatisticsScope asOf={state.asOf} granularity={resolvedGranularity} source="raw" />

    <div className={styles.printMeta}><strong>{t('measurements.title')}</strong><span>{range.startDate} {range.startTime} — {range.stopDate} {range.stopTime}</span><span>{t('reports.lane')}: {range.lane || t('reports.allLanes')} · {t('measurements.groupBy')}: {resolvedGranularity} · {t('measurements.sampleCount')}: {summary.complete || 0}</span><span>{t('measurements.unit')}: {t('measurements.length')} m · {t('measurements.width')} m · {t('measurements.height')} m · {t('measurements.speed')} km/h</span></div>

    <div className={styles.filters}>
      <DesignField label={t('reports.startDate')}><input type="date" value={range.startDate} onChange={(event) => updateRange('startDate', event.target.value)}/></DesignField>
      <DesignField label={t('reports.startTime')}><input type="time" value={range.startTime} onChange={(event) => updateRange('startTime', event.target.value)}/></DesignField>
      <DesignField label={t('reports.stopDate')}><input type="date" value={range.stopDate} onChange={(event) => updateRange('stopDate', event.target.value)}/></DesignField>
      <DesignField label={t('reports.stopTime')}><input type="time" value={range.stopTime} onChange={(event) => updateRange('stopTime', event.target.value)}/></DesignField>
      <DesignField label={t('reports.lane')}><select value={range.lane} onChange={(event) => updateRange('lane', event.target.value)}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{lane}</option>)}</select></DesignField>
      <DesignField label={t('measurements.groupBy')}><select value={range.groupBy} onChange={(event) => updateRange('groupBy', event.target.value)}><option value="auto">{t('statistics.auto')}</option><option value="hour">{t('measurements.hour')}</option><option value="day">{t('measurements.day')}</option><option value="month">{t('measurements.month')}</option></select></DesignField>
      <DesignField label={t('measurements.dataStatus')}><select value={range.measurementStatus} onChange={(event) => updateRange('measurementStatus', event.target.value)}><option value="">{t('common.all')}</option><option value="complete">{t('measurements.complete')}</option><option value="zero">{t('measurements.zero')}</option><option value="missing">{t('measurements.missing')}</option><option value="invalid">{t('measurements.invalid')}</option></select></DesignField>
      <label className={styles.checkLabel}><input type="checkbox" checked={Boolean(range.comparePrevious)} onChange={(event) => updateRange('comparePrevious', event.target.checked)}/><span>{t('measurements.comparePrevious')}</span></label>
      <DesignButton variant="primary" icon="search" onClick={() => load(range)} disabled={state.loading}>{state.loading ? t('common.loading') : t('common.search')}</DesignButton>
      <DesignButton icon="clear" onClick={() => { const next = { ...range, lane: '', typeCar: '', detailedClassCode: '', measurementStatus: '' }; setRange(next); load(next); }}>{t('common.clearFilters')}</DesignButton>
    </div>

    <ActionFeedback status={state.loading ? 'loading' : state.error ? 'error' : state.asOf ? 'success' : ''}>{state.loading ? t('common.updating') : state.error ? t('common.updateFailed') : state.asOf ? `${t('common.updated')} ${state.asOf}` : ''}</ActionFeedback>
    {state.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={() => load()}>{t('common.retry')}</DesignButton>}>{state.error}</StateMessage>}

    <div className={styles.metrics}>
       <MetricCard icon="database" label={t('measurements.total')} value={formatNumber(summary.total || 0, lang)} animatedValue={summary.total || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('measurements.selectedRange')} />
       <MetricCard icon="circleCheck" tone="success" label={t('measurements.complete')} value={formatNumber(summary.complete || 0, lang)} animatedValue={summary.complete || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={`${formatNumber(summary.coverage || 0, lang)}%`} />
       <MetricCard icon="alertTriangle" tone="warning" label={t('measurements.incomplete')} value={formatNumber(issueTotal, lang)} animatedValue={issueTotal} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('measurements.reviewDetails')} />
       <MetricCard icon="speed" label={t('measurements.averageSpeed')} value={formatMetricValue(summary.metrics?.speed?.average, 'speed')} animatedValue={summary.metrics?.speed?.average || null} valueFormatter={(value) => formatMetricValue(value, 'speed')} meta="km/h" />
    </div>

    {summary.comparison && <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.comparison')}</span><h2>{t('measurements.previousPeriod')}</h2></div><strong>{summary.comparison.previousRange?.startDate} — {summary.comparison.previousRange?.stopDate}</strong></div><div className={styles.statGrid}><div><span>{t('measurements.total')}</span><strong>{formatNumber(summary.comparison.total?.delta || 0, lang)}</strong><small>{t('measurements.change')}</small></div><div><span>{t('measurements.coverage')}</span><strong>{summary.comparison.coverage?.delta || 0}%</strong><small>{t('measurements.change')}</small></div><div><span>{t('measurements.length')}</span><strong>{summary.comparison.metrics?.length?.delta === null ? '—' : `${formatMetricValue(summary.comparison.metrics?.length?.delta, 'length')} m`}</strong><small>{t('measurements.change')}</small></div><div><span>{t('measurements.speed')}</span><strong>{summary.comparison.metrics?.speed?.delta === null ? '—' : `${formatMetricValue(summary.comparison.metrics?.speed?.delta, 'speed')} km/h`}</strong><small>{t('measurements.change')}</small></div></div>{summary.qualityChange && <p className={styles.qualitySummary}>{t('measurements.sensorQuality')}: <strong>{t(`measurements.${summary.qualityChange.direction}`)}</strong> · {t('measurements.issueRate')} {summary.qualityChange.issueRateDelta}%</p>}</article>}

    <article className={styles.card}>
      <div className={styles.cardHeader}><div><span>{t('measurements.metricOverview')}</span><h2>{t('measurements.primaryStats')}</h2></div><strong>{summary.complete || 0} {t('measurements.samples')}</strong></div>
      <div className={styles.metricSelector}>{metricCards.map((item) => <button type="button" key={item.key} className={metric === item.key ? styles.metricSelected : ''} onClick={() => setMetric(item.key)}><AppIcon name={item.icon} size={16}/><span>{item.label}</span><strong>{formatMetricValue(item.value, item.key)} <small>{item.unit}</small></strong></button>)}</div>
      <div className={styles.statGrid}>
        <div><span>{t('measurements.average')}</span><strong>{formatMetricValue(selectedMetric.average, metric)} <small>{unit}</small></strong></div>
        <div><span>{t('measurements.minimum')}</span><strong>{formatMetricValue(selectedMetric.min, metric)} <small>{unit}</small></strong></div>
        <div><span>{t('measurements.maximum')}</span><strong>{formatMetricValue(selectedMetric.max, metric)} <small>{unit}</small></strong></div>
        <div><span>{t('measurements.sampleCount')}</span><strong>{formatNumber(selectedMetric.sampleCount || 0, lang)}</strong></div>
      </div>
    </article>

    <div className={styles.reportGrid}>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.distribution')}</span><h2>{metricLabel(metric, t)}</h2></div><strong>{unit}</strong></div><DistributionChart items={summary.distributions?.[metric] || []} unit={unit} emptyLabel={t('measurements.noData')}/></article>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.trend')}</span><h2>{metricLabel(metric, t)}</h2></div><strong>{t(`statistics.${resolvedGranularity}`)}</strong></div><TrendChart items={summary.trend || []} metric={metric} emptyLabel={t('measurements.noData')}/></article>
    </div>

    <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.advanced')}</span><h2>{t('measurements.speedSizeRelationship')}</h2></div><strong>{t('measurements.completeOnly')}</strong></div><div className={styles.tableWrap}><table><thead><tr><th>{t('measurements.relationship')}</th><th>{t('measurements.correlation')}</th><th>{t('measurements.sampleCount')}</th></tr></thead><tbody>{[['speedLength', t('measurements.speedLength')], ['speedWidth', t('measurements.speedWidth')], ['speedHeight', t('measurements.speedHeight')]].map(([key, label]) => <tr key={key}><td>{label}</td><td>{summary.correlation?.[key]?.coefficient === null || summary.correlation?.[key]?.coefficient === undefined ? '—' : summary.correlation[key].coefficient}</td><td>{formatNumber(summary.correlation?.[key]?.samples || 0, lang)}</td></tr>)}{!summary.correlation && <tr><td colSpan="3" className={styles.empty}>{t('measurements.noData')}</td></tr>}</tbody></table></div></article>

    <div className={styles.reportGrid}>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.byClass')}</span><h2>{t('measurements.vehicleClasses')}</h2></div><strong>{summary.vehicleClasses?.length || 0}</strong></div><div className={styles.tableWrap}><table><thead><tr><th>{t('measurements.class')}</th><th>{t('measurements.count')}</th><th>{t('measurements.coverage')}</th><th>{t('measurements.avgLength')}</th><th>{t('measurements.avgHeight')}</th><th>{t('measurements.avgSpeed')}</th></tr></thead><tbody>{(summary.vehicleClasses || []).map((item) => <tr key={`${item.group}-${item.code}-${item.name}`}><td><strong>{lang === 'th' ? item.name : item.name}</strong><small>{item.group}{item.code ? ` · ${item.code}` : ''}</small></td><td>{formatNumber(item.total || 0, lang)}</td><td>{item.coverage || 0}%</td><td>{formatMetricValue(item.metrics?.length?.average, 'length')} m</td><td>{formatMetricValue(item.metrics?.height?.average, 'height')} m</td><td>{formatMetricValue(item.metrics?.speed?.average, 'speed')} km/h</td></tr>)}{!summary.vehicleClasses?.length && <tr><td colSpan="6" className={styles.empty}>{t('measurements.noData')}</td></tr>}</tbody></table></div></article>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.byLane')}</span><h2>{t('measurements.laneComparison')}</h2></div><strong>{summary.lanes?.length || 0}</strong></div><div className={styles.tableWrap}><table><thead><tr><th>{t('reports.lane')}</th><th>{t('measurements.count')}</th><th>{t('measurements.coverage')}</th><th>{t('measurements.avgWidth')}</th><th>{t('measurements.avgSpeed')}</th></tr></thead><tbody>{(summary.lanes || []).map((item) => <tr key={item.lane}><td><strong>{item.lane}</strong></td><td>{formatNumber(item.total || 0, lang)}</td><td>{item.coverage || 0}%</td><td>{formatMetricValue(item.metrics?.width?.average, 'width')} m</td><td>{formatMetricValue(item.metrics?.speed?.average, 'speed')} km/h</td></tr>)}{!summary.lanes?.length && <tr><td colSpan="5" className={styles.empty}>{t('measurements.noData')}</td></tr>}</tbody></table></div></article>
    </div>

    <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.dataQuality')}</span><h2>{t('measurements.issueBreakdown')}</h2></div><strong>{hasIssueFilter ? measurementStatusLabel(range.measurementStatus, t) : t('common.all')}</strong></div><div className={styles.issueGrid}><button type="button" onClick={() => { const next = { ...range, measurementStatus: 'zero' }; setRange(next); load(next); }}><AppIcon name="info" size={16}/><span>{t('measurements.zero')}</span><strong>{formatNumber(summary.issues?.zero || 0, lang)}</strong></button><button type="button" onClick={() => { const next = { ...range, measurementStatus: 'missing' }; setRange(next); load(next); }}><AppIcon name="imageOff" size={16}/><span>{t('measurements.missing')}</span><strong>{formatNumber(summary.issues?.missing || 0, lang)}</strong></button><button type="button" onClick={() => { const next = { ...range, measurementStatus: 'invalid' }; setRange(next); load(next); }}><AppIcon name="alertTriangle" size={16}/><span>{t('measurements.invalid')}</span><strong>{formatNumber(summary.issues?.invalid || 0, lang)}</strong></button></div></article>

    <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('measurements.detail')}</span><h2>{t('measurements.incompleteRecords')} ({formatNumber(state.issues?.total || 0, lang)})</h2></div><div className={styles.pagination}><button type="button" disabled={state.loading || (state.issues?.page || 1) <= 1} onClick={() => load(range, state.issues.page - 1)}><AppIcon name="chevronLeft" size={15}/>{t('common.previous')}</button><strong>{state.issues?.page || 1} / {state.issues?.totalPages || 1}</strong><button type="button" disabled={state.loading || !state.issues?.totalPages || state.issues.page >= state.issues.totalPages} onClick={() => load(range, state.issues.page + 1)}>{t('common.next')}<AppIcon name="chevronRight" size={15}/></button></div></div><div className={styles.tableWrap}><table><thead><tr><th>{t('reports.dateTime')}</th><th>{t('reports.lane')}</th><th>{t('measurements.class')}</th><th>{t('measurements.length')}</th><th>{t('measurements.width')}</th><th>{t('measurements.height')}</th><th>{t('measurements.speed')}</th><th>{t('measurements.status')}</th></tr></thead><tbody>{state.loading ? <tr><td colSpan="8" className={styles.empty}>{t('common.loading')}</td></tr> : issueItems.map((item) => <tr key={item._id || item.id_vehicle} className={styles.clickableRow} tabIndex="0" onClick={() => setSelected(normalizeTransaction(item, lang))} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(normalizeTransaction(item, lang)); } }}><td>{formatDateTime(new Date(item.timestamp || item.stamp), lang)}</td><td>{item.lane || '—'}</td><td>{item.detailedClassName || item.typeCar || '—'}</td><td>{formatMetricValue(Number(item.long) / 1000, 'length')} m</td><td>{formatMetricValue(Number(item.width) / 1000, 'width')} m</td><td>{formatMetricValue(Number(item.hight) / 1000, 'height')} m</td><td>{formatMetricValue(item.speed, 'speed')} km/h</td><td><span className={styles.issueBadge}>{measurementStatusLabel(item.measurementIssue, t)}</span></td></tr>)}{!state.loading && !issueItems.length && <tr><td colSpan="8" className={styles.empty}>{t('measurements.noIssueData')}</td></tr>}</tbody></table></div></article>
    <TransactionDetailDialog vehicle={selected} stages={buildTransactionStages(selected, t)} token={token} isLive={false} onClose={() => setSelected(null)} />
  </section>;
}
