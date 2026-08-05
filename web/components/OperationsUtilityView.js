import { useCallback, useEffect, useMemo, useState } from 'react';
import { normalizeTransaction, searchReportTransactions } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatDateTime, useLanguage } from '../lib/i18n';
import TransactionDetailDialog, { buildTransactionStages } from './TransactionDetailDialog';
import AppIcon from './AppIcon';
import ActionFeedback from './ActionFeedback';
import { DataTable, DesignButton, DesignField, PageHeader, PanelCard, StateMessage, StatusBadge } from './DesignSystemPrimitives';
import styles from '../styles/WorkspaceViews.module.css';

function todayDate() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function OperationsUtilityView({ activeKey, dashboard, socketConnected, onRefresh, onNavigate, request, token }) {
  const { t, lang } = useLanguage();
  const [issueFilter, setIssueFilter] = useState('all');
  const [laneFilter, setLaneFilter] = useState('');
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [notificationItems, setNotificationItems] = useState([]);
  const [notificationPage, setNotificationPage] = useState(1);
  const [notificationInfo, setNotificationInfo] = useState({ total: 0, totalPages: 0 });
  const [notificationState, setNotificationState] = useState({ loading: true, error: '', success: false });
  const [selected, setSelected] = useState(null);
  const notificationRows = useMemo(() => notificationItems.map((item) => normalizeTransaction(item, lang)), [lang, notificationItems]);
  const detailStages = useMemo(() => buildTransactionStages(selected, t), [selected, t]);
  const healthServices = dashboard.systemHealth?.services || {};

  const loadNotifications = useCallback(async (nextPage = 1) => {
    setNotificationState({ loading: true, error: '', success: false });
    try {
      const statusMap = { all: 'needs_review', lpr: 'missing_lpr', pcd: 'missing_pcd', overview: 'missing_overview', ocr: 'missing_ocr', province: 'missing_province' };
      const date = todayDate();
      const result = await searchReportTransactions({
        token,
        startDate: date,
        stopDate: date,
        lane: laneFilter,
        status: statusMap[issueFilter] || 'needs_review',
        page: nextPage,
        pageSize: 50,
      });
      setNotificationItems(Array.isArray(result?.items) ? result.items : []);
      setNotificationInfo({ total: Number(result?.total || 0), totalPages: Number(result?.totalPages || 0) });
      setNotificationPage(Number(result?.page || nextPage));
      setNotificationState({ loading: false, error: '', success: true });
    } catch (error) {
      setNotificationState({ loading: false, error: t('common.dataError'), success: false });
    }
  }, [issueFilter, laneFilter, t, token]);

  useEffect(() => {
    if (activeKey !== 'notifications') return;
    loadNotifications(notificationPage);
  }, [activeKey, loadNotifications, notificationPage]);

  useEffect(() => {
    if (activeKey !== 'notifications') return undefined;
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [activeKey, token]);

  useEffect(() => {
    if (!request?.requestId) return;
    setIssueFilter(request.issueFilter || 'all');
    setLaneFilter(request.lane === undefined || request.lane === null ? '' : String(request.lane));
  }, [request?.requestId]);

  function inspectRow(event, row) {
    event.stopPropagation();
    setSelected(row);
  }

  if (activeKey === 'notifications') return (
    <section className={styles.page} aria-labelledby="notifications-title">
      <PageHeader className={styles.pageHeader} eyebrow={t('utility.notificationEyebrow')} title={t('utility.notificationTitle')} subtitle={t('utility.notificationSubtitle')} actions={<DesignButton variant="primary" icon="refresh" onClick={() => loadNotifications(notificationPage)} disabled={notificationState.loading} aria-busy={notificationState.loading}>{notificationState.loading ? t('common.loading') : t('utility.refresh')}</DesignButton>} />
      <ActionFeedback status={notificationState.loading ? 'loading' : notificationState.error ? 'error' : notificationState.success ? 'success' : ''}>{notificationState.loading ? t('common.updating') : notificationState.error ? t('common.updateFailed') : t('common.updated')}</ActionFeedback>
      <div className={styles.filters}>
        <DesignField label={t('reports.lane')}><select value={laneFilter} onChange={(event) => { setLaneFilter(event.target.value); setNotificationPage(1); }}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{t('overview.lane')} {lane}</option>)}</select></DesignField>
        <DesignField label={t('utility.issue')}><select value={issueFilter} onChange={(event) => { setIssueFilter(event.target.value); setNotificationPage(1); }}><option value="all">{t('reports.allResults')}</option><option value="lpr">{t('utility.missingLpr')}</option><option value="pcd">{t('utility.missingPcd')}</option><option value="overview">{t('utility.missingOverview')}</option><option value="ocr">{t('utility.missingOcr')}</option><option value="province">{t('utility.missingProvince')}</option></select></DesignField>
      </div>
      {notificationState.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={() => loadNotifications(notificationPage)}>{t('common.retry')}</DesignButton>}>{notificationState.error}</StateMessage>}
      <article className={styles.card}>
        <div className={styles.tableWrap}>
          <DataTable headers={[t('utility.time'), t('utility.plate'), t('common.lane'), t('utility.issue'), '']}>
              {notificationState.loading && <tr><td colSpan="5" className={styles.empty}>{t('common.loading')}</td></tr>}
              {!notificationState.loading && notificationRows.map((row) => <tr key={row.id}>
                <td>{formatDateTime(row.timestamp, lang)}</td>
                <td><strong>{row.plate}</strong></td>
                <td>{row.lane}</td>
                <td><span className={styles.issueCell}><AppIcon name="alertTriangle" size={14}/>{[!row.hasLpr && t('utility.missingLpr'), !row.hasPcd && t('utility.missingPcd'), row.overviewExpected && !row.hasOverview && t('utility.missingOverview'), !row.hasOcr && t('utility.missingOcr'), !row.hasProvince && t('utility.missingProvince')].filter(Boolean).join(' · ')}</span></td>
                <td><button type="button" className={styles.inspectButton} aria-label={`${t('utility.inspect')} ${row.plate}`} onClick={(event) => inspectRow(event, row)}><AppIcon name="eye" size={15}/>{t('utility.inspect')}</button></td>
              </tr>)}
          </DataTable>
          {!notificationState.loading && !notificationRows.length && <StateMessage kind="empty" icon="circleCheck" title={t('utility.noIncomplete')} />}
        </div>
        <div className={styles.pagination}>
          <span>{notificationInfo.total.toLocaleString()} {t('transactions.resultCount')} · {t('common.page')} {notificationPage} / {notificationInfo.totalPages || 1}</span>
          <div><button type="button" disabled={notificationState.loading || notificationPage <= 1} onClick={() => setNotificationPage((page) => page - 1)}>{t('common.previous')}</button><strong>{notificationPage} / {notificationInfo.totalPages || 1}</strong><button type="button" disabled={notificationState.loading || !notificationInfo.totalPages || notificationPage >= notificationInfo.totalPages} onClick={() => setNotificationPage((page) => page + 1)}>{t('common.next')}</button></div>
        </div>
      </article>
      <TransactionDetailDialog vehicle={selected} stages={detailStages} token={token} isLive={false} onClose={() => setSelected(null)} />
    </section>
  );

  if (activeKey === 'devices') {
    const devices = [
      { key: 'lpr', name: t('utility.deviceCamera'), icon: 'camera' },
      { key: 'pcd', name: t('utility.deviceLidar'), icon: 'lidar' },
      { key: 'ocr', name: t('utility.deviceOcr'), icon: 'ocr' },
      { key: 'database', name: t('utility.deviceDatabase'), icon: 'database' },
      { key: 'socket', name: t('utility.deviceSocket'), icon: 'network' },
      { key: 'wim', name: t('utility.deviceWim'), icon: 'cloud' },
    ];
    return <section className={styles.page} aria-labelledby="devices-title"><PageHeader className={styles.pageHeader} eyebrow={t('utility.deviceEyebrow')} title={t('utility.deviceTitle')} subtitle={t('utility.deviceSubtitle')} actions={<DesignButton variant="primary" icon="refresh" onClick={onRefresh} disabled={dashboard.refreshing} aria-busy={dashboard.refreshing}>{dashboard.refreshing ? t('common.loading') : t('utility.refresh')}</DesignButton>} /><ActionFeedback status={dashboard.refreshing ? 'loading' : dashboard.error ? 'error' : dashboard.refreshedAt ? 'success' : ''}>{dashboard.refreshing ? t('common.updating') : dashboard.error ? t('common.updateFailed') : dashboard.refreshedAt ? `${t('common.updated')} ${formatDateTime(dashboard.refreshedAt, lang)}` : ''}</ActionFeedback><div className={styles.deviceGrid} aria-label={t('utility.deviceTitle')}>{devices.map((device) => {
      const service = { ...(healthServices[device.key] || { status: 'unknown', detail: t('utility.noTelemetry') }) };
      if (device.key === 'socket' && socketConnected !== null) {
        service.status = socketConnected ? 'healthy' : 'unavailable';
        service.detail = socketConnected ? t('utility.socketConnected') : t('utility.socketDisconnected');
      }
      const status = service.status || 'unknown';
      const statusLabel = status === 'healthy' ? t('utility.healthy') : status === 'degraded' ? t('utility.degraded') : status === 'unavailable' ? t('utility.unavailable') : status === 'not_configured' ? t('common.notConfigured') : t('utility.unknown');
      return <article key={device.name}><span className={styles.deviceIcon}><AppIcon name={device.icon} size={18}/></span><div><strong>{device.name}</strong><span>{service.detail || t('utility.noTelemetry')}</span></div><StatusBadge status={status === 'healthy' ? 'success' : status === 'degraded' ? 'warning' : status === 'unavailable' ? 'error' : 'unknown'} icon={status === 'healthy' ? 'circleCheck' : 'info'}>{statusLabel}</StatusBadge></article>;
    })}</div><PanelCard as="article" className={styles.card} eyebrow={t('utility.discoveredLanes')} title={t('utility.lanesFound')}><div className={styles.chips}>{dashboard.lanes.map((lane) => <span key={lane}>{t('common.lane')} {lane}</span>)}{!dashboard.lanes.length && <StateMessage kind="empty" icon="info" title={t('utility.noLane')} />}</div></PanelCard></section>;
  }

  return <section className={styles.page} aria-labelledby="preferences-title"><PageHeader className={styles.pageHeader} eyebrow={t('utility.preferencesEyebrow')} title={t('utility.preferencesTitle')} subtitle={t('utility.preferencesSubtitle')} /><article className={styles.settingsCard}><div><strong>{t('utility.account')}</strong><span>{t('utility.operator')}</span></div><div><strong>{t('utility.language')}</strong><span>{t('utility.languageHint')}</span></div><div><strong>{t('utility.integration')}</strong><span>{t('utility.readOnly')}</span></div></article></section>;
}
