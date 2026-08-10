import { useEffect, useState } from 'react';
import { createStatisticsSnapshot, exportReportTransactions, fetchStatisticsOverview, normalizeTransaction, readReportFilters, writeStatisticsFilters } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatDateTime, formatNumber, useLanguage } from '../lib/i18n';
import HourlyTrendChart from './HourlyTrendChart';
import DailyTrendChart from './DailyTrendChart';
import StatisticsScope from './StatisticsScope';
import AppIcon from './AppIcon';
import ActionFeedback from './ActionFeedback';
import PrintReportChrome from './PrintReportChrome';
import { DesignButton, DesignField, MetricCard, PageHeader, StateMessage } from './DesignSystemPrimitives';
import styles from '../styles/WorkspaceViews.module.css';

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function classOptionLabel(item, lang) {
  const name = lang === 'th' ? item.nameTh || item.name : item.name;
  const code = item.code || item.legacyCode;
  return code ? `${name} (${code})` : name;
}

const QUALITY_FILTERS = [
  ['missing_lpr', 'missingLpr'],
  ['missing_pcd', 'missingPcd'],
  ['missing_overview', 'missingOverview'],
  ['missing_ocr', 'missingOcr'],
  ['missing_province', 'missingProvince'],
];

export default function TransactionReportView({ token, transactionRevision = 0 }) {
  const { t, lang } = useLanguage();
  const [range, setRange] = useState(() => readReportFilters({ startDate: localDate(0), startTime: '00:00', stopDate: localDate(0), stopTime: '23:59', lane: '', typeCar: '', detailedClassCode: '', vehicleClassFilter: '' }));
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [data, setData] = useState({ loading: true, error: '', summary: null, vehicleClassSummary: null, asOf: '', statisticsSource: null });
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  async function load(nextRange = range, snapshotAsOf = '') {
    if (!nextRange.startDate || !nextRange.stopDate || !nextRange.startTime || !nextRange.stopTime) return;
    const asOf = snapshotAsOf || createStatisticsSnapshot();
    writeStatisticsFilters(nextRange, { report: 'traffic' });
    setData((current) => ({ ...current, loading: true, error: '' }));
    try {
      const statistics = await fetchStatisticsOverview({ token, ...nextRange, asOf });
      setData({ loading: false, error: '', summary: statistics?.report || null, vehicleClassSummary: statistics?.vehicleClasses || null, asOf: statistics?.asOf || asOf, statisticsSource: statistics?.source || null });
    } catch (error) {
      setData((current) => ({ ...current, loading: false, error: error.message || t('common.dataError') }));
    }
  }

  useEffect(() => { load(); }, [transactionRevision]);

  function clearFilters() {
    const nextRange = { ...range, lane: '', typeCar: '', detailedClassCode: '', vehicleClassFilter: '' };
    setRange(nextRange);
    load(nextRange);
  }

  function printReportPage() {
    if (typeof window !== 'undefined') window.print();
  }

  async function exportCsv() {
    setExporting(true);
    setExportStatus('loading');
    try {
      const result = await exportReportTransactions({ token, ...range, asOf: data.asOf });
      const rows = result.items.map((item) => {
        const row = normalizeTransaction(item, lang);
        return [formatDateTime(new Date(row.timestamp), lang), row.lane, row.plate, row.province, row.type, row.speed, row.dimensions, row.id];
      });
      const csv = [['Date/time', 'Lane', 'Plate', 'Province', 'Vehicle type', 'Speed', 'Dimensions (m)', 'Transaction ID'], ...rows]
        .map((columns) => columns.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `3d-report-${range.startDate}-${range.stopDate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setExportStatus('success');
    } catch (error) {
      setExportStatus('error');
      setData((current) => ({ ...current, error: error.message || t('common.dataError') }));
    } finally {
      setExporting(false);
    }
  }

  const summary = data.summary || {};
  const quality = summary.quality || {};

  return <section className={styles.page} data-print-document="traffic-summary" data-print-orientation="landscape">
    <PageHeader className={styles.pageHeader} eyebrow={t('statistics.trafficEyebrow')} title={t('statistics.trafficTitle')} subtitle={t('statistics.trafficSubtitle')} actions={<>
      <DesignButton variant="primary" icon="download" onClick={exportCsv} disabled={exporting} aria-busy={exporting}>{exporting ? t('reports.exporting') : t('reports.export')}</DesignButton>
      <DesignButton icon="print" onClick={printReportPage}>{t('reports.print')}</DesignButton>
    </>} />
    <PrintReportChrome code="RPT-3D-TRAFFIC" eyebrow={t('statistics.trafficEyebrow')} title={t('statistics.trafficTitle')} subtitle={t('statistics.trafficSubtitle')} agency={t('brand.department')} system={t('brand.system')}
      meta={[
        { label: t('reports.selectedRange'), value: `${range.startDate} ${range.startTime} - ${range.stopDate} ${range.stopTime}` },
        { label: t('reports.lane'), value: range.lane || t('reports.allLanes') },
        { label: t('statistics.snapshot'), value: data.asOf ? formatDateTime(new Date(data.asOf), lang) : t('common.loading') },
      ]}
      legend={[{ tone: 'success', label: t('transactions.complete') }, { tone: 'warning', label: t('overview.needsReview') }]}/>
    <ActionFeedback status={exportStatus}>{exportStatus === 'loading' ? t('reports.exporting') : exportStatus === 'error' ? t('common.updateFailed') : t('common.updated')}</ActionFeedback>
    <StatisticsScope asOf={data.asOf} granularity={range.startDate === range.stopDate ? 'hour' : 'day'} source={data.statisticsSource} />
    <div className={styles.filters}>
      <DesignField label={t('reports.startDate')}><input type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.startTime')}><input type="time" value={range.startTime} onChange={(event) => setRange({ ...range, startTime: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopDate')}><input type="date" value={range.stopDate} onChange={(event) => setRange({ ...range, stopDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopTime')}><input type="time" value={range.stopTime} onChange={(event) => setRange({ ...range, stopTime: event.target.value })}/></DesignField>
      <DesignField label={t('reports.lane')}><select value={range.lane} onChange={(event) => setRange({ ...range, lane: event.target.value })}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{lane}</option>)}</select></DesignField>
      <DesignField label={t('overview.vehicleClass')}><select value={range.vehicleClassFilter} onChange={(event) => { const selectedClass = (data.vehicleClassSummary?.details || []).find((item) => item.key === event.target.value); setRange({ ...range, vehicleClassFilter: event.target.value, typeCar: selectedClass?.source === 'legacy' ? selectedClass.legacyCode : '', detailedClassCode: selectedClass?.source === 'detailed' ? selectedClass.code : '' }); }}><option value="">{t('common.all')}</option>{(data.vehicleClassSummary?.details || []).map((item) => <option key={item.key} value={item.key}>{classOptionLabel(item, lang)}</option>)}</select></DesignField>
      <DesignButton variant="primary" icon="search" onClick={() => load()} disabled={data.loading} aria-busy={data.loading}>{data.loading ? t('common.loading') : t('common.search')}</DesignButton>
      <DesignButton icon="clear" onClick={clearFilters}>{t('common.clearFilters')}</DesignButton>
    </div>
    <ActionFeedback status={data.loading ? 'loading' : data.error ? 'error' : data.asOf ? 'success' : ''}>{data.loading ? t('common.updating') : data.error ? t('common.updateFailed') : data.asOf ? `${t('common.updated')} ${data.asOf}` : ''}</ActionFeedback>
    {data.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={() => load()}>{t('common.retry')}</DesignButton>}>{data.error}</StateMessage>}
    <div className={styles.metrics}>
      <MetricCard icon="truck" label={t('overview.totalVehicles')} value={formatNumber(summary.total || 0, lang)} animatedValue={summary.total || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('reports.selectedRange')} />
      <MetricCard icon="circleCheck" tone="success" label={t('transactions.complete')} value={formatNumber(summary.transaction?.complete || 0, lang)} animatedValue={summary.transaction?.complete || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={`${formatNumber(summary.transaction?.completeness || 0, lang)}%`} />
      <MetricCard icon="alertTriangle" tone="warning" label={t('overview.needsReview')} value={formatNumber(summary.transaction?.needsReview || 0, lang)} animatedValue={summary.transaction?.needsReview || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('overview.recordsNeedReview')} />
      <MetricCard icon="speed" label={t('overview.averageSpeed')} value={summary.averageSpeed ? `${Number(summary.averageSpeed).toFixed(1)}` : '—'} animatedValue={summary.averageSpeed || null} valueFormatter={(value) => Number(value).toFixed(1)} meta={t('overview.kmh')} />
    </div>
    {data.vehicleClassSummary?.groups?.length ? <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('overview.classLabel')}</span><h2>{t('overview.vehicleClass')}</h2></div><strong>{formatNumber(data.vehicleClassSummary.total, lang)} {t('overview.records')}</strong></div><div className={styles.classBreakdown}>{data.vehicleClassSummary.groups.map((group) => <div className={styles.classBreakdownRow} key={group.group}><span>{t(`overview.vehicleGroups.${group.group}`) === `overview.vehicleGroups.${group.group}` ? group.name : t(`overview.vehicleGroups.${group.group}`)}</span><i><b style={{ width: `${group.percent}%` }}/></i><strong>{formatNumber(group.count, lang)} <small>{group.percent}%</small></strong></div>)}</div></article> : null}
    <div className={styles.reportGrid}>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{t('overview.qualityLabel')}</span><h2>{t('overview.dataQuality')}</h2></div><strong>{formatNumber(summary.transaction?.needsReview || 0, lang)} {t('overview.recordsNeedReview')}</strong></div><div className={styles.qualityRows}>{QUALITY_FILTERS.map(([filter, key]) => <div key={filter} className={styles.qualityRow}><AppIcon name={key === 'missingLpr' ? 'lpr' : key === 'missingOverview' ? 'camera' : key === 'missingPcd' ? 'pointCloud' : key === 'missingOcr' ? 'ocr' : 'globe'} size={15}/><span>{t(`overview.${key}`)}</span><i><b style={{ width: `${summary.total ? Math.min(100, Number(quality[key] || 0) / summary.total * 100) : 0}%` }}/></i><strong>{formatNumber(Number(quality[key] || 0), lang)}</strong></div>)}</div></article>
      <article className={styles.card}><div className={styles.cardHeader}><div><span>{range.startDate === range.stopDate ? t('reports.hourlyTrend') : t('reports.dailyTrend')}</span><h2>{t('reports.byTime')}</h2></div></div>{range.startDate === range.stopDate ? <HourlyTrendChart items={summary.hourly || []} mode="traffic" ariaLabel={t('reports.byTime')} /> : <DailyTrendChart items={summary.daily || []} ariaLabel={t('reports.dailyTrend')} labels={{ complete: t('reports.readComplete'), incomplete: t('reports.readIncomplete'), notRead: t('reports.readNot') }}/>}</article>
    </div>
  </section>;
}
