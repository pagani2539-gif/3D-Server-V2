import { useEffect, useMemo, useState } from 'react';
import { todayInputWindow } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { useLanguage, formatNumber, formatTime } from '../lib/i18n';
import { buildDashboardStats } from '../lib/dashboardStats';
import AppIcon from './AppIcon';
import ActionFeedback from './ActionFeedback';
import AnimatedNumber from './AnimatedNumber';
import { DesignButton, DesignField, MetricCard } from './DesignSystemPrimitives';
import StatisticsScope from './StatisticsScope';
import styles from '../styles/OverviewStatistics.module.css';

const timeLabel = (hour) => `${String(hour).padStart(2, '0')}:00`;

function classLabel(item, t, lang) {
  const translated = t(`overview.vehicleGroups.${item.group}`);
  return translated.startsWith('overview.vehicleGroups.') ? (lang === 'th' ? item.nameTh || item.name : item.name) : translated;
}

function detailLabel(item, lang) {
  return lang === 'th' ? item.nameTh || item.name : item.name;
}

function trendLabel(stats, t) {
  if (stats.traffic.trendPercent === null) return t('overview.noTrafficBaseline');
  const prefix = stats.traffic.trendPercent > 0 ? '+' : '';
  return `${prefix}${stats.traffic.trendPercent}% ${t('overview.vsPreviousHour')}`;
}

function comparisonLabel(value) {
  if (value === null || value === undefined) return '—';
  return `${value > 0 ? '+' : ''}${value}%`;
}

function rateClass(rate, styles) {
  if (rate >= 95) return styles.good;
  if (rate >= 90) return styles.warn;
  return styles.danger;
}

function completenessClass(rate, styles) {
  if (rate >= 90) return styles.good;
  if (rate >= 80) return styles.warn;
  return styles.danger;
}

function incompleteClass(count, total, styles) {
  const rate = total ? (count / total) * 100 : 0;
  if (rate <= 10) return styles.good;
  if (rate <= 20) return styles.warn;
  return styles.danger;
}

function qualityClass(count, total, styles) {
  if (!count) return styles.qualityGood;
  return total && (count / total) > 0.05 ? styles.qualityDanger : styles.qualityWarning;
}

export default function OverviewDashboard({ dashboard, filters, onRefresh, onNavigate, token }) {
  const { t, lang } = useLanguage();
  const [draftFilters, setDraftFilters] = useState(filters || todayInputWindow());
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const stats = useMemo(() => dashboard.overviewSummary || buildDashboardStats(dashboard.transactions), [dashboard.overviewSummary, dashboard.transactions]);
  const vehicleGroups = dashboard.vehicleClassSummary?.groups || [];
  const legacyVehicleTypes = stats.vehicleTypes || [];
  const maxHourly = Math.max(...stats.hourly.map((item) => item.count), 1);
  const maxType = Math.max(...(vehicleGroups.length ? vehicleGroups : legacyVehicleTypes).map((item) => item.count), 1);
  const refreshed = dashboard.refreshedAt ? formatTime(dashboard.refreshedAt, lang) : '—';
  const latestDataAt = dashboard.overviewDashboardSummary?.freshness?.latestDataAt ? formatTime(dashboard.overviewDashboardSummary.freshness.latestDataAt, lang) : '—';
  const activeLaneCount = stats.activeLaneCount === undefined ? stats.lanes.length : stats.activeLaneCount;
  const laneSubline = stats.configuredLaneCount ? `${formatNumber(stats.configuredLaneCount, lang)} ${t('overview.configuredLanes')}` : t('overview.dynamicLanes');
  const appliedFilters = filters || todayInputWindow();
  const today = todayInputWindow();
  const isTodayRange = appliedFilters.startDate === today.startDate && appliedFilters.stopDate === today.stopDate;
  const pageTitle = isTodayRange ? t('overview.title') : t('overview.rangeTitle');
  const integerFormatter = (value) => formatNumber(Math.round(value), lang);
  const decimalFormatter = (value) => Number(value).toFixed(1);
  const feedbackStatus = dashboard.refreshing ? 'loading' : dashboard.error ? 'error' : dashboard.refreshedAt ? 'success' : '';
  const feedbackMessage = dashboard.refreshing ? t('common.updating') : dashboard.error ? t('common.updateFailed') : dashboard.refreshedAt ? `${t('common.updated')} ${refreshed}` : '';

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    setDraftFilters(appliedFilters);
  }, [appliedFilters.startDate, appliedFilters.stopDate, appliedFilters.lane]);

  function applyFilters() {
    if (!draftFilters.startDate || !draftFilters.stopDate || draftFilters.startDate > draftFilters.stopDate) return;
    onRefresh({ ...draftFilters });
  }

  function transactionRequest(extra = {}) {
    return { startDate: appliedFilters.startDate, stopDate: appliedFilters.stopDate, lane: appliedFilters.lane, ...extra };
  }

  return <section className={styles.page}>
    <header className={styles.header}>
      <div><p>{t('overview.eyebrow')}</p><h1>{pageTitle}</h1><span>{t('overview.subtitle')}</span></div>
      <div><small>{t('overview.latestData')} {latestDataAt} · {t('overview.updated')} {refreshed}</small><button type="button" onClick={onRefresh} disabled={dashboard.refreshing} aria-busy={dashboard.refreshing}><AppIcon name="refresh" size={16}/>{dashboard.refreshing ? t('common.loading') : t('overview.refreshData')}</button></div>
    </header>

    <ActionFeedback status={feedbackStatus}>{feedbackMessage}</ActionFeedback>

    <div className={styles.filters} role="search" aria-label={t('overview.title')}>
      <DesignField className={styles.filterField} label={t('reports.startDate')}><input type="date" value={draftFilters.startDate} onChange={(event) => setDraftFilters({ ...draftFilters, startDate: event.target.value })}/></DesignField>
      <DesignField className={styles.filterField} label={t('reports.stopDate')}><input type="date" value={draftFilters.stopDate} onChange={(event) => setDraftFilters({ ...draftFilters, stopDate: event.target.value })}/></DesignField>
      <DesignField className={styles.filterField} label={t('reports.lane')}><select value={draftFilters.lane} onChange={(event) => setDraftFilters({ ...draftFilters, lane: event.target.value })}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{t('overview.lane')} {lane}</option>)}</select></DesignField>
      <DesignButton className={styles.filterButton} variant="primary" icon="search" onClick={applyFilters} disabled={dashboard.refreshing || !draftFilters.startDate || !draftFilters.stopDate || draftFilters.startDate > draftFilters.stopDate} aria-busy={dashboard.refreshing}>{dashboard.refreshing ? t('common.loading') : t('common.search')}</DesignButton>
      <small className={styles.filterHelp}>{t('overview.subtitle')}</small>
    </div>

    {dashboard.error && <div className={styles.error} role="alert">{dashboard.error}<button type="button" onClick={onRefresh} disabled={dashboard.refreshing} aria-busy={dashboard.refreshing}><AppIcon name="refresh" size={16}/>{dashboard.refreshing ? t('common.loading') : t('common.retry')}</button></div>}
    <StatisticsScope asOf={dashboard.statisticsAsOf} granularity={filters.startDate === filters.stopDate ? 'hour' : 'day'} source={dashboard.statisticsSource} />

    <div className={styles.metrics}>
      <MetricCard icon="truck" label={t('overview.totalVehicles')} animatedValue={stats.total} valueFormatter={integerFormatter} meta={isTodayRange ? t('overview.sinceMidnight') : t('overview.selectedRange')} onClick={() => onNavigate('transactions', transactionRequest())}/>
      <MetricCard icon="activity" tone="processing" label={t('overview.lastHourVehicles')} animatedValue={stats.traffic.recentCount} valueFormatter={integerFormatter} meta={trendLabel(stats, t)}/>
      <MetricCard icon="lane" label={t('overview.lanesWithData')} animatedValue={activeLaneCount} valueFormatter={integerFormatter} meta={laneSubline}/>
      <MetricCard icon="check" tone="success" label={t('overview.dataComplete')} animatedValue={stats.completeness} valueFormatter={(value) => `${Math.round(value)}%`} meta={`${formatNumber(stats.complete, lang)} / ${formatNumber(stats.total, lang)} ${t('overview.records')}`}/>
      <MetricCard icon="lpr" label={t('overview.lprReadRate')} animatedValue={stats.quality.lprReadRate} valueFormatter={(value) => `${Math.round(value)}%`} meta={`${formatNumber(stats.quality.lprRead, lang)} / ${formatNumber(stats.total, lang)} ${t('overview.records')}`}/>
      <MetricCard icon="alertTriangle" tone="warning" label={t('overview.needsReview')} animatedValue={stats.quality.needsReview} valueFormatter={integerFormatter} meta={`${Math.round(stats.quality.needsReviewRate)}% ${t('overview.ofRecords')}`} onClick={() => onNavigate('notifications')}/>
    </div>

    <div className={styles.charts}>
      <article className={styles.card}>
        <header>
          <div><span>{t('overview.trafficLabel')}</span><h2>{t('overview.trafficByHour')}</h2></div>
          <div className={styles.chartMeta}>
            <div><span>{t('overview.peakPeriod')}</span><strong>{stats.peak.count ? timeLabel(stats.peak.hour) : '—'}</strong><small><AnimatedNumber value={stats.peak.count} formatter={integerFormatter}/> {t('overview.vehicles')}</small></div>
            <div><span>{t('overview.averageSpeed')}</span><strong>{stats.averageSpeed === null ? '—' : <AnimatedNumber value={stats.averageSpeed} formatter={decimalFormatter}/>}</strong><small>{t('overview.kmh')}</small></div>
            <div><span>{t('overview.vsYesterday')}</span><strong className={stats.comparison?.todayVsYesterdayPercent < 0 ? styles.negative : styles.positive}>{comparisonLabel(stats.comparison?.todayVsYesterdayPercent)}</strong><small>{stats.comparison?.yesterday === null || stats.comparison?.yesterday === undefined ? t('overview.noHistoricalData') : `${formatNumber(stats.comparison.yesterday, lang)} ${t('overview.vehicles')}`}</small></div>
          </div>
        </header>
        <div className={styles.hourly} role="img" aria-label={t('overview.trafficByHour')}>
          {stats.hourly.map((item) => <div key={item.hour} title={`${timeLabel(item.hour)} ${item.count} ${t('overview.vehicles')}`}><b>{item.count || ''}</b><i style={{ height: `${Math.max((item.count / maxHourly) * 100, item.count ? 5 : 1)}%` }}/><small>{item.hour % 3 === 0 ? String(item.hour).padStart(2, '0') : ''}</small></div>)}
        </div>
      </article>
      <article className={styles.card}>
        <header><div><span>{t('overview.classLabel')}</span><h2><AppIcon name="vehicle" size={16}/> {t('overview.vehicleClass')}</h2></div></header>
        {vehicleGroups.length ? <div className={styles.typeList} aria-label={t('overview.vehicleClass')}>
          {vehicleGroups.slice(0, 8).map((group) => <details className={styles.typeGroup} key={group.group}>
            <summary>
              <span className={styles.typeLabel}><strong>{classLabel(group, t, lang)}</strong><small>{group.percent}%</small></span>
              <i><b style={{ width: `${(group.count / maxType) * 100}%` }}/></i>
              <strong>{formatNumber(group.count, lang)}</strong>
            </summary>
            <div className={styles.typeDetails}>
              {(group.details || []).map((item) => <div key={item.key}><span>{detailLabel(item, lang)}{item.code ? <small>{item.code}</small> : null}</span><strong>{formatNumber(item.count, lang)}</strong></div>)}
            </div>
          </details>)}
        </div> : <div className={styles.typeList}>{legacyVehicleTypes.length ? legacyVehicleTypes.slice(0, 8).map((item) => <div className={styles.legacyType} key={item.type}><span>Class {item.type}</span><i><b style={{ width: `${(item.count / maxType) * 100}%` }}/></i><strong>{formatNumber(item.count, lang)}</strong></div>) : <p className={styles.empty}>{t('overview.noTodayData')}</p>}</div>}
      </article>
    </div>

    <article className={styles.card}>
      <header><div><span>{t('overview.lanePerformanceLabel')}</span><h2>{t('overview.lanePerformance')}</h2></div><button className={styles.liveAction} type="button" onClick={() => onNavigate('live')}><AppIcon name="live" size={15}/>{t('overview.viewLive')}</button></header>
      <div className={styles.tableWrap}><table><thead><tr><th><AppIcon name="lane" size={13}/>{t('overview.lane')}</th><th>{t('overview.vehicleCount')}</th><th>{t('overview.lastHour')}</th><th>{t('overview.share')}</th><th>{t('overview.average')}</th><th>{t('overview.lprReadRate')}</th><th>{t('overview.complete')}</th><th>{t('overview.incomplete')}</th><th>{t('overview.latest')}</th></tr></thead><tbody>{stats.lanes.map((lane) => <tr key={lane.lane} onClick={() => onNavigate('transactions', transactionRequest({ lane: lane.lane }))} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onNavigate('transactions', transactionRequest({ lane: lane.lane })); } }} tabIndex="0" role="button" aria-label={`${t('overview.lane')} ${lane.lane}`}><td><strong>{t('common.lane')} {lane.lane}</strong></td><td>{formatNumber(lane.count, lang)}</td><td>{formatNumber(lane.recentCount, lang)}</td><td>{stats.total ? Math.round((lane.count / stats.total) * 100) : 0}%</td><td>{lane.averageSpeed === null ? '—' : `${lane.averageSpeed.toFixed(1)} ${t('overview.kmh')}`}</td><td><b className={rateClass(lane.lprReadRate, styles)}>{lane.lprReadRate}%</b></td><td><b className={completenessClass(lane.completeness, styles)}>{lane.completeness}%</b></td><td><b className={incompleteClass(lane.count - lane.complete, lane.count, styles)}>{formatNumber(lane.count - lane.complete, lang)}</b></td><td>{lane.latest ? formatTime(lane.latest, lang) : '—'}</td></tr>)}</tbody></table>{!dashboard.loading && stats.lanes.length === 0 && <div className={styles.empty}>{t('overview.noLaneData')}</div>}</div>
    </article>

    <div className={styles.quality}>
      <article className={styles.card}>
        <header><div><span>{t('overview.qualityLabel')}</span><h2>{t('overview.dataQuality')}</h2><small className={styles.headerNote}>{formatNumber(stats.quality.needsReview, lang)} {t('overview.recordsNeedReview')}</small></div><button className={styles.alertAction} type="button" onClick={() => onNavigate('notifications')}><AppIcon name="bell" size={15}/>{t('overview.openNotifications')}</button></header>
        <div className={styles.qualityGrid}>
          <button className={qualityClass(stats.quality.missingLpr, stats.total, styles)} type="button" onClick={() => onNavigate('notifications', { issueFilter: 'lpr' })}><AppIcon name="lpr" size={17}/><span>{t('overview.missingLpr')}</span><strong>{formatNumber(stats.quality.missingLpr, lang)}</strong><small>{stats.total ? Math.round((stats.quality.missingLpr / stats.total) * 100) : 0}%</small></button>
          <button className={qualityClass(stats.quality.missingOverview, stats.total, styles)} type="button" onClick={() => onNavigate('notifications', { issueFilter: 'overview' })}><AppIcon name="camera" size={17}/><span>{t('overview.missingOverview')}</span><strong>{formatNumber(stats.quality.missingOverview, lang)}</strong><small>{stats.total ? Math.round((stats.quality.missingOverview / stats.total) * 100) : 0}%</small></button>
          <button className={qualityClass(stats.quality.missingPcd, stats.total, styles)} type="button" onClick={() => onNavigate('notifications', { issueFilter: 'pcd' })}><AppIcon name="pointCloud" size={17}/><span>{t('overview.missingPcd')}</span><strong>{formatNumber(stats.quality.missingPcd, lang)}</strong><small>{stats.total ? Math.round((stats.quality.missingPcd / stats.total) * 100) : 0}%</small></button>
          <button className={qualityClass(stats.quality.missingOcr, stats.total, styles)} type="button" onClick={() => onNavigate('notifications', { issueFilter: 'ocr' })}><AppIcon name="ocr" size={17}/><span>{t('overview.missingOcr')}</span><strong>{formatNumber(stats.quality.missingOcr, lang)}</strong><small>{stats.total ? Math.round((stats.quality.missingOcr / stats.total) * 100) : 0}%</small></button>
          <button className={qualityClass(stats.quality.missingProvince, stats.total, styles)} type="button" onClick={() => onNavigate('notifications', { issueFilter: 'province' })}><AppIcon name="globe" size={17}/><span>{t('overview.missingProvince')}</span><strong>{formatNumber(stats.quality.missingProvince, lang)}</strong><small>{stats.total ? Math.round((stats.quality.missingProvince / stats.total) * 100) : 0}%</small></button>
        </div>
      </article>
    </div>
  </section>;
}
