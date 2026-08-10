import { useEffect, useMemo, useState } from 'react';
import { createStatisticsSnapshot, fetchStatisticsOverview, readReportFilters, writeStatisticsFilters } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatNumber, useLanguage } from '../lib/i18n';
import ActionFeedback from './ActionFeedback';
import { DesignButton, DesignField, MetricCard, PageHeader, StateMessage } from './DesignSystemPrimitives';
import StatisticsScope from './StatisticsScope';
import PrintReportChrome from './PrintReportChrome';
import styles from '../styles/WorkspaceViews.module.css';

function localDate() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function className(item, lang) {
  if (lang === 'th') return item.nameTh || item.name;
  return item.name;
}

export default function VehicleClassReportView({ token, transactionRevision = 0 }) {
  const { t, lang } = useLanguage();
  const [range, setRange] = useState(() => readReportFilters({ startDate: localDate(), startTime: '00:00', stopDate: localDate(), stopTime: '23:59', lane: '' }));
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [state, setState] = useState({ loading: true, error: '', summary: null, asOf: '', statisticsSource: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  async function load(nextRange = range) {
    const asOf = createStatisticsSnapshot();
    writeStatisticsFilters(nextRange, { report: 'classes' });
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const statistics = await fetchStatisticsOverview({ token, ...nextRange, asOf });
      setState({ loading: false, error: '', summary: statistics?.vehicleClasses || null, asOf: statistics?.asOf || asOf, statisticsSource: statistics?.source || null });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message || t('common.dataError') }));
    }
  }

  useEffect(() => { load(); }, [token, transactionRevision]);

  const summary = state.summary || { total: 0, groups: [], details: [] };
  const coverage = useMemo(() => {
    const detailed = (summary.details || []).filter((item) => item.source === 'detailed').reduce((total, item) => total + Number(item.count || 0), 0);
    const legacy = (summary.details || []).filter((item) => item.source === 'legacy').reduce((total, item) => total + Number(item.count || 0), 0);
    const unknown = Math.max(0, Number(summary.total || 0) - detailed - legacy);
    return { detailed, legacy, unknown, detailedRate: summary.total ? Math.round(detailed / summary.total * 100) : 0 };
  }, [summary]);

  function clearFilters() {
    const next = { ...range, lane: '' };
    setRange(next);
    load(next);
  }

  return <section className={styles.page} data-print-document="vehicle-class" data-print-orientation="landscape">
    <PageHeader className={styles.pageHeader} eyebrow={t('statistics.classEyebrow')} title={t('statistics.classTitle')} subtitle={t('statistics.classSubtitle')} actions={<DesignButton icon="print" onClick={() => window.print()}>{t('reports.print')}</DesignButton>} />
    <PrintReportChrome code="RPT-3D-CLASS" eyebrow={t('statistics.classEyebrow')} title={t('statistics.classTitle')} subtitle={t('statistics.classSubtitle')} agency={t('brand.department')} system={t('brand.system')}
      meta={[
        { label: t('reports.selectedRange'), value: `${range.startDate} ${range.startTime} - ${range.stopDate} ${range.stopTime}` },
        { label: t('reports.lane'), value: range.lane || t('reports.allLanes') },
        { label: t('overview.records'), value: formatNumber(summary.total || 0, lang) },
      ]}
      legend={[{ tone: 'success', label: t('statistics.detailedCoverage') }, { tone: 'warning', label: t('statistics.unknownClass') }, { tone: 'unknown', label: t('statistics.legacyClass') }]}/>
    <StatisticsScope asOf={state.asOf} granularity="day" source={state.statisticsSource} />
    <div className={styles.filters}>
      <DesignField label={t('reports.startDate')}><input type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.startTime')}><input type="time" value={range.startTime} onChange={(event) => setRange({ ...range, startTime: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopDate')}><input type="date" value={range.stopDate} onChange={(event) => setRange({ ...range, stopDate: event.target.value })}/></DesignField>
      <DesignField label={t('reports.stopTime')}><input type="time" value={range.stopTime} onChange={(event) => setRange({ ...range, stopTime: event.target.value })}/></DesignField>
      <DesignField label={t('reports.lane')}><select value={range.lane} onChange={(event) => setRange({ ...range, lane: event.target.value })}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{lane}</option>)}</select></DesignField>
      <DesignButton variant="primary" icon="search" onClick={() => load()} disabled={state.loading}>{state.loading ? t('common.loading') : t('common.search')}</DesignButton>
      <DesignButton icon="clear" onClick={clearFilters}>{t('common.clearFilters')}</DesignButton>
    </div>
    <ActionFeedback status={state.loading ? 'loading' : state.error ? 'error' : state.asOf ? 'success' : ''}>{state.loading ? t('common.updating') : state.error ? t('common.updateFailed') : state.asOf ? `${t('common.updated')} ${state.asOf}` : ''}</ActionFeedback>
    {state.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={() => load()}>{t('common.retry')}</DesignButton>}>{state.error}</StateMessage>}
    <div className={styles.metrics}>
      <MetricCard icon="vehicle" label={t('statistics.totalClassified')} value={formatNumber(summary.total || 0, lang)} animatedValue={summary.total || 0} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('reports.selectedRange')} />
      <MetricCard icon="circleCheck" tone="success" label={t('statistics.detailedCoverage')} value={`${coverage.detailedRate}%`} animatedValue={coverage.detailedRate} valueFormatter={(value) => `${Math.round(value)}%`} meta={`${formatNumber(coverage.detailed, lang)} ${t('overview.records')}`} />
      <MetricCard icon="database" label={t('statistics.legacyClass')} value={formatNumber(coverage.legacy, lang)} animatedValue={coverage.legacy} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('statistics.legacyHint')} />
      <MetricCard icon="alertTriangle" tone="warning" label={t('statistics.unknownClass')} value={formatNumber(coverage.unknown, lang)} animatedValue={coverage.unknown} valueFormatter={(value) => formatNumber(Math.round(value), lang)} meta={t('statistics.reviewClass')} />
    </div>
    <article className={styles.card}>
      <div className={styles.cardHeader}><div><span>{t('statistics.groupBreakdown')}</span><h2>{t('overview.vehicleClass')}</h2></div><strong>{formatNumber(summary.total || 0, lang)} {t('overview.records')}</strong></div>
      <div className={styles.classBreakdown}>{(summary.groups || []).map((group) => <div className={styles.classBreakdownRow} key={group.group}><span>{t(`overview.vehicleGroups.${group.group}`) === `overview.vehicleGroups.${group.group}` ? group.name : t(`overview.vehicleGroups.${group.group}`)}</span><i aria-hidden="true"><b style={{ width: `${group.percent || 0}%` }}/></i><strong>{formatNumber(group.count || 0, lang)} <small>{group.percent || 0}%</small></strong></div>)}{!state.loading && !(summary.groups || []).length ? <div className={styles.empty}>{t('common.noData')}</div> : null}</div>
    </article>
    <article className={styles.card}>
      <div className={styles.cardHeader}><div><span>{t('statistics.detailBreakdown')}</span><h2>{t('statistics.classCode')}</h2></div><strong>{(summary.details || []).length}</strong></div>
      <div className={styles.tableWrap}><table><thead><tr><th>{t('statistics.source')}</th><th>{t('statistics.classCode')}</th><th>{t('overview.vehicleClass')}</th><th>{t('statistics.group')}</th><th>{t('measurements.count')}</th><th>%</th></tr></thead><tbody>{(summary.details || []).map((item) => <tr key={item.key}><td>{t(`statistics.${item.source}`)}</td><td><strong>{item.code || item.legacyCode || '—'}</strong></td><td>{className(item, lang)}</td><td>{t(`overview.vehicleGroups.${item.group}`) === `overview.vehicleGroups.${item.group}` ? item.groupName : t(`overview.vehicleGroups.${item.group}`)}</td><td>{formatNumber(item.count || 0, lang)}</td><td>{item.percent || 0}%</td></tr>)}{!state.loading && !(summary.details || []).length ? <tr><td colSpan="6" className={styles.empty}>{t('common.noData')}</td></tr> : null}</tbody></table></div>
    </article>
  </section>;
}
