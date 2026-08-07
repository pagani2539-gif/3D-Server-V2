import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeTransaction } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatTime, useLanguage } from '../lib/i18n';
import { useBodyScrollLock } from '../lib/bodyScrollLock';
import PointCloudViewer from './PointCloudViewer';
import TransactionDetailDialog, { buildTransactionStages, splitDimensions } from './TransactionDetailDialog';
import VehicleTransactionTable, { getTransactionStatus } from './VehicleTransactionTable';
import ActionFeedback from './ActionFeedback';
import AnimatedNumber from './AnimatedNumber';
import AppIcon from './AppIcon';
import { DesignButton, MetricCard, StatusBadge } from './DesignSystemPrimitives';
import styles from '../styles/OperationsDashboard.module.css';
import detailStyles from '../styles/RealtimeDetail.module.css';

function Icon({ name, className = '' }) {
  return <AppIcon name={name} className={className || detailStyles.inlineIcon} size={18}/>;
}

function formatCount(value, lang) {
  return new Intl.NumberFormat(lang === 'th' ? 'th-TH' : 'en-US').format(Number(value) || 0);
}

export default function OperationsDashboard({ dashboard, onRefresh, token }) {
  const { t, lang } = useLanguage();
  const [clock, setClock] = useState(new Date());
  const [selectedId, setSelectedId] = useState(null);
  const [followLive, setFollowLive] = useState(true);
  const [detailId, setDetailId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [laneFilter, setLaneFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [highlightVehicleId, setHighlightVehicleId] = useState(null);
  const previousLatestId = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const rows = useMemo(() => dashboard.transactions
    .map((raw) => ({
      ...normalizeTransaction(raw, lang),
      raw,
      hasOcr: Boolean(raw.license_plate),
      hasOverview: Boolean(raw.pathOverviewImage),
      hasClass: raw.typeCar !== undefined && raw.typeCar !== null && raw.typeCar !== '',
    }))
    .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()), [dashboard.transactions, lang]);

  const latestVehicle = rows[0];
  const selectedVehicle = rows.find((row) => row.id === selectedId) || latestVehicle;
  const isLiveVehicle = Boolean(selectedVehicle && latestVehicle && selectedVehicle.id === latestVehicle.id && followLive);
  const selectedMediaAssets = useMemo(() => ({
    pcd: selectedVehicle?.pcdImage || '',
    overview: selectedVehicle?.overviewImage || '',
    lpr: selectedVehicle?.lprImage || '',
    ocr: selectedVehicle?.lprCropImage || '',
  }), [selectedVehicle?.id, selectedVehicle?.lprCropImage, selectedVehicle?.lprImage, selectedVehicle?.overviewImage, selectedVehicle?.pcdImage]);
  const selectedMediaKey = useMemo(() => JSON.stringify([selectedVehicle?.id || '', selectedMediaAssets]), [selectedMediaAssets, selectedVehicle?.id]);
  const [mediaReadyKey, setMediaReadyKey] = useState('');
  const dimensions = splitDimensions(selectedVehicle?.dimensions);
  const complete = Boolean(selectedVehicle?.hasPcd && selectedVehicle?.hasLpr && selectedVehicle?.hasOcr);
  const selectedTime = selectedVehicle?.timestamp ? new Date(selectedVehicle.timestamp).getTime() : 0;
  const systemHealthy = !dashboard.error && latestVehicle?.timestamp && clock.getTime() - selectedTime < 10 * 60000;
  const filteredRows = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase('th');
    return rows.filter((row) => {
      const matchesQuery = !query || [row.plate, row.province, row.id, row.lane, row.station].some((value) => String(value || '').toLocaleLowerCase('th').includes(query));
      const matchesLane = !laneFilter || String(row.lane) === laneFilter;
      const matchesStatus = statusFilter === 'all' || getTransactionStatus(row, lang).key === statusFilter;
      return matchesQuery && matchesLane && matchesStatus;
    });
  }, [laneFilter, lang, rows, searchTerm, statusFilter]);
  const detailVehicle = rows.find((row) => row.id === detailId) || null;
  const stages = buildTransactionStages(selectedVehicle, t);
  const integerFormatter = (value) => formatCount(Math.round(value), lang);
  const overviewDisabled = Boolean(selectedVehicle && selectedVehicle.overviewExpected === false && !selectedVehicle.hasOverview);
  const mediaReady = !selectedVehicle || mediaReadyKey === selectedMediaKey;

  useEffect(() => {
    let cancelled = false;
    setMediaReadyKey('');
    const sources = [...new Set(Object.values(selectedMediaAssets).filter(Boolean))];
    if (!sources.length) {
      setMediaReadyKey(selectedMediaKey);
      return undefined;
    }

    const preloadTasks = sources.map((source) => new Promise((resolve) => {
      const image = new Image();
      const settle = () => {
        image.onload = null;
        image.onerror = null;
        resolve();
      };
      image.onload = settle;
      image.onerror = settle;
      image.src = source;
    }));

    Promise.all(preloadTasks).then(() => {
      if (!cancelled) setMediaReadyKey(selectedMediaKey);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedMediaAssets, selectedMediaKey]);

  const synchronizedLoading = <div className={styles.mediaSyncLoading} role="status"><Icon name="activity"/><span>{t('common.loading')}</span></div>;
  const liveStats = useMemo(() => {
    const summary = dashboard.overviewSummary || {};
    const total = Number.isFinite(Number(summary.total)) ? Number(summary.total) : rows.length;
    const recentFallback = rows.filter((row) => {
      const timestamp = new Date(row.timestamp || 0).getTime();
      return timestamp > 0 && clock.getTime() - timestamp <= 60 * 60 * 1000;
    }).length;
    const recentCount = Number.isFinite(Number(summary.traffic?.recentCount)) ? Number(summary.traffic.recentCount) : recentFallback;
    const speedValues = dashboard.transactions.map((item) => Number(item.speed)).filter((value) => Number.isFinite(value) && value >= 0);
    const fallbackAverageSpeed = speedValues.length ? speedValues.reduce((sum, value) => sum + value, 0) / speedValues.length : null;
    const averageSpeed = Number.isFinite(Number(summary.averageSpeed)) ? Number(summary.averageSpeed) : fallbackAverageSpeed;
    const completeCount = rows.filter((row) => row.hasPcd && row.hasLpr && row.hasOcr).length;
    const completeness = Number.isFinite(Number(summary.completeness)) ? Number(summary.completeness) : (total ? completeCount / total * 100 : 0);
    const needsReview = Number.isFinite(Number(summary.quality?.needsReview)) ? Number(summary.quality.needsReview) : Number(dashboard.alerts || 0);
    const trendPercent = Number.isFinite(Number(summary.traffic?.trendPercent)) ? Number(summary.traffic.trendPercent) : null;
    return { total, recentCount, averageSpeed, completeness, needsReview, trendPercent };
  }, [clock, dashboard.alerts, dashboard.overviewSummary, dashboard.transactions, rows]);

  useEffect(() => {
    const latestId = latestVehicle?.id || null;
    if (latestId && previousLatestId.current && latestId !== previousLatestId.current) {
      setHighlightVehicleId(latestId);
      const timeout = window.setTimeout(() => setHighlightVehicleId(null), 1400);
      previousLatestId.current = latestId;
      return () => window.clearTimeout(timeout);
    }
    previousLatestId.current = latestId;
    return undefined;
  }, [latestVehicle?.id]);

  useBodyScrollLock(Boolean(detailVehicle));

  useEffect(() => {
    if (!rows.length) {
      setSelectedId(null);
      return;
    }
    if (followLive || !selectedId || !rows.some((row) => row.id === selectedId)) setSelectedId(rows[0].id);
  }, [rows, followLive, selectedId]);

  function selectVehicle(id) {
    setSelectedId(id);
    setFollowLive(id === latestVehicle?.id);
  }

  function openVehicleDetail(id) {
    selectVehicle(id);
    setDetailId(id);
  }

  function closeVehicleDetail() {
    setDetailId(null);
  }

  function moveVehicleDetail(direction) {
    if (!detailVehicle) return;
    const index = rows.findIndex((row) => row.id === detailVehicle.id);
    const next = rows[index + direction];
    if (next) openVehicleDetail(next.id);
  }

  function returnToLive() {
    setFollowLive(true);
    setSelectedId(latestVehicle?.id || null);
  }

  useEffect(() => {
    if (!detailVehicle) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeVehicleDetail();
      if (event.key === 'ArrowLeft') moveVehicleDetail(-1);
      if (event.key === 'ArrowRight') moveVehicleDetail(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detailVehicle]);

  return <section className={styles.workspace} aria-label={t('live.ariaLabel')}>
    <header className={styles.commandHeader}>
      <div>
        <p>{t('live.eyebrow')}</p>
        <h1>{t('live.title')}</h1>
        <span>{selectedVehicle?.station !== '—' ? selectedVehicle?.station : t('live.stationFallback')} · {dashboard.lanes.length} {t('live.lanes')}</span>
      </div>
      <div className={styles.headerStatus}>
        <StatusBadge status={systemHealthy ? 'success' : 'unknown'} icon={systemHealthy ? 'circleCheck' : 'info'}>{systemHealthy ? t('live.healthy') : t('live.checking')}</StatusBadge>
        <time dateTime={clock.toISOString()}>{formatTime(clock, lang)}</time>
        <DesignButton variant="primary" icon="refresh" onClick={onRefresh} disabled={dashboard.refreshing} aria-busy={dashboard.refreshing}>{dashboard.refreshing ? t('common.loading') : t('live.refresh')}</DesignButton>
      </div>
    </header>

    <ActionFeedback status={dashboard.refreshing ? 'loading' : dashboard.error ? '' : dashboard.refreshedAt ? 'success' : ''}>
      {dashboard.refreshing ? t('common.updating') : dashboard.refreshedAt ? `${t('common.updated')} ${formatTime(dashboard.refreshedAt, lang)}` : ''}
    </ActionFeedback>

    {dashboard.error && <div className={styles.error} role="alert"><span>{dashboard.error}</span><DesignButton icon="refresh" onClick={onRefresh} disabled={dashboard.refreshing} aria-busy={dashboard.refreshing}>{dashboard.refreshing ? t('common.loading') : t('live.retry')}</DesignButton></div>}

    <section className={styles.liveStats} aria-label={t('live.statsAria')}>
      <div className={styles.liveStatsHeader}>
        <span>{t('live.statsEyebrow')}</span>
        <small>{t('live.statsScope')}</small>
      </div>
      <div className={styles.liveStatsGrid}>
        <MetricCard className={styles.liveStatCard} icon="truck" label={t('live.statsTotal')} animatedValue={liveStats.total} valueFormatter={integerFormatter} meta={t('live.statsRecords')} />
        <MetricCard className={styles.liveStatCard} tone="processing" icon="activity" label={t('live.statsLastHour')} animatedValue={liveStats.recentCount} valueFormatter={integerFormatter} meta={liveStats.trendPercent === null ? t('live.statsNoComparison') : `${liveStats.trendPercent > 0 ? '+' : ''}${Math.round(liveStats.trendPercent)}% ${t('live.statsVsPrevious')}`} />
        <MetricCard
          className={styles.liveStatCard}
          icon="speed"
          label={t('live.statsAvgSpeed')}
          value={liveStats.averageSpeed === null ? '—' : `${Number(liveStats.averageSpeed).toFixed(1)}`}
          animatedValue={liveStats.averageSpeed === null ? undefined : liveStats.averageSpeed}
          valueFormatter={(value) => Number(value).toFixed(1)}
          meta={t('live.statsKmh')}
        />
        <MetricCard
          className={styles.liveStatCard}
          tone="success"
          icon="check"
          label={t('live.statsComplete')}
          animatedValue={liveStats.completeness}
          valueFormatter={(value) => `${Math.round(value)}%`}
          meta={<><AnimatedNumber value={liveStats.needsReview} formatter={integerFormatter} duration={350}/> {t('live.statsNeedsReview')}</>}
        />
      </div>
    </section>

    <div className={styles.primaryGrid}>
      <article className={styles.pointCloudPanel} aria-label={t('live.pointCloud')}>
        <div className={styles.panelTop}>
          <div><strong className={styles.viewerTitle}>{t('live.viewer')} · {t('common.lane')} {selectedVehicle?.lane || '—'}</strong></div>
          <div className={styles.viewerMeta}>
            <span className={styles.transactionMeta}>{selectedVehicle?.id ? `ID ${String(selectedVehicle.id).slice(-8)}` : t('live.noTransaction')}</span>
            <span className={selectedVehicle?.hasPcd ? styles.readyMeta : styles.waitingMeta}>{selectedVehicle?.hasPcd ? t('common.renderReady') : t('common.waitingPcd')}</span>
          </div>
        </div>
        {mediaReady ? <PointCloudViewer key={selectedMediaKey} transactionId={selectedVehicle?.id} fallbackImage={selectedVehicle?.pcdImage} token={token} label={selectedVehicle?.plate}/> : synchronizedLoading}
      </article>

       <aside className={styles.vehiclePanel}>
         <div className={styles.vehicleOcr}>
           <div className={styles.vehicleOcrHeader}><span><Icon name="ocr"/> {t('live.ocrCrop')}</span><b className={complete ? styles.complete : styles.processing}><Icon name={complete ? 'check' : 'activity'}/>{complete ? t('live.completed') : selectedVehicle ? t('common.processing') : t('common.waiting')}</b></div>
           <div className={styles.vehicleOcrImage}>{mediaReady ? (selectedVehicle?.lprCropImage ? <img key={`${selectedMediaKey}-ocr`} src={selectedVehicle.lprCropImage} alt={`OCR ${selectedVehicle.plate}`}/> : <div className={styles.empty}><Icon name="scan"/><span>{t('live.noCrop')}</span></div>) : synchronizedLoading}</div>
           <span className={styles.ocrResultLabel}>{t('live.recognizedText')}</span>
           <strong>{selectedVehicle?.plate || '—'}</strong>
           <small>{selectedVehicle?.province || '—'}</small>
         </div>
        <div className={styles.summaryGrid}>
          <div><span><Icon name="lane"/> {t('common.lane')}</span><strong>{selectedVehicle?.lane || '—'}</strong></div>
          <div><span><Icon name="vehicle"/> {t('common.vehicleClass')}</span><strong>{selectedVehicle?.type || '—'}</strong></div>
          <div><span><Icon name="speed"/> {t('common.speed')}</span><strong>{selectedVehicle?.speed || '—'}</strong></div>
          <div><span><Icon name="clock"/> {t('common.timestamp')}</span><strong>{selectedVehicle?.timestamp ? formatTime(selectedVehicle.timestamp, lang) : '—'}</strong></div>
        </div>
        <p className={styles.groupLabel}><Icon name="ruler"/> {t('live.measurements')}</p>
        <div className={styles.dimensions}>{[[t('table.length'), 'length'], [t('table.width'), 'width'], [t('table.height'), 'height']].map(([label, icon], index) => <div key={label}><span><Icon name={icon}/> {label}</span><strong>{dimensions[index]} <small>m</small></strong></div>)}</div>
        <div className={styles.identity}><span><Icon name="database"/> {t('live.transactionId')}</span><strong title={selectedVehicle?.id || ''}>{selectedVehicle?.id || '—'}</strong></div>
       </aside>
     </div>

     <div className={styles.evidenceGrid}>
       <article className={`${styles.cameraPanel} ${styles.lprPanel}`}>
         <div className={styles.panelTop}><div><span className={styles.recording}><Icon name="lpr"/> {t('live.lprCamera')}</span><strong>{t('live.licensePlateCamera')} · {t('common.lane')} {selectedVehicle?.lane || '—'}</strong></div></div>
         <div className={styles.cameraView}>{mediaReady ? (selectedVehicle?.lprImage ? <img key={`${selectedMediaKey}-lpr`} className={styles.cameraImage} src={selectedVehicle.lprImage} alt={`LPR ${selectedVehicle.plate}`}/> : <div className={styles.empty}><Icon name="lpr"/><span>{t('live.noLpr')}</span></div>) : synchronizedLoading}</div>
       </article>
      <article className={`${styles.cameraPanel} ${overviewDisabled ? styles.cameraDisabled : ''}`} aria-label={`${t('live.overview')} ${overviewDisabled ? t('live.overviewDisabledStatus') : ''}`.trim()}><div className={styles.panelTop}><div><span className={overviewDisabled ? styles.disabledCamera : styles.recording}><Icon name={overviewDisabled ? 'cameraOff' : 'camera'}/> {t('live.overview')}{overviewDisabled ? ` · ${t('live.overviewDisabledStatus')}` : ''}</span><strong>{t('live.vehicleOverview')} · {t('common.lane')} {selectedVehicle?.lane || '—'}</strong></div></div><div className={styles.cameraView}>{mediaReady ? (selectedVehicle?.overviewImage ? <img key={`${selectedMediaKey}-overview`} className={styles.cameraImage} src={selectedVehicle.overviewImage} alt={`${t('live.overview')} ${selectedVehicle.plate}`}/> : overviewDisabled ? <div className={`${styles.empty} ${styles.disabledEmpty}`} role="status"><Icon name="cameraOff"/><span>{t('live.overviewDisabled')}</span></div> : <div className={styles.empty} role="status"><Icon name="camera"/><span>{t('live.noOverview')}</span></div>) : synchronizedLoading}</div></article>
      <article className={styles.ocrPanel}><div className={styles.sectionHead}><div><span><Icon name="ocr"/> {t('live.ocrEvidence')}</span><h2>{t('live.recognizedText')}</h2></div><b className={selectedVehicle?.hasOcr ? styles.successBadge : styles.warningBadge}>{selectedVehicle?.hasOcr ? t('live.recognized') : t('common.waiting')}</b></div><div className={styles.ocrBody}><div className={styles.cropView}>{mediaReady ? (selectedVehicle?.lprCropImage ? <img key={`${selectedMediaKey}-ocr-evidence`} src={selectedVehicle.lprCropImage} alt={`${t('transactions.plate')} ${selectedVehicle.plate}`}/> : <div className={styles.empty}><Icon name="scan"/><span>{t('live.noCrop')}</span></div>) : synchronizedLoading}</div><div className={styles.ocrResult}><span>{t('live.recognizedText')}</span><strong>{selectedVehicle?.plate || '—'}</strong><small>{selectedVehicle?.province || '—'}</small><p>{t('live.confidence')}</p></div></div></article>
    </div>

    <article className={`${detailStyles.recentVehicles} ${styles.recentSlot}`}>
      <div className={detailStyles.recentToolbar}>
        <div className={detailStyles.recentHeader}><div><span>{t('live.recentEyebrow')}</span><h2>{t('live.recentVehicles')}</h2></div>{!isLiveVehicle && latestVehicle && <button type="button" className={detailStyles.newLiveButton} onClick={returnToLive}><Icon name="activity"/> {t('live.returnToLive')}</button>}</div>
        <div className={detailStyles.recentFilters} role="search" aria-label={t('live.recentVehicles')}>
        <label className={detailStyles.recentSearch}><Icon name="search"/><span className={detailStyles.srOnly}>{t('live.searchPlaceholder')}</span><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder={t('live.searchPlaceholder')} /></label>
        <span className={detailStyles.recentToday}>{t('common.today')}</span>
        <label className={detailStyles.recentSelect}><span className={detailStyles.srOnly}>{t('common.lane')}</span><select aria-label={t('common.lane')} value={laneFilter} onChange={(event) => setLaneFilter(event.target.value)}><option value="">{t('live.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{t('common.lane')} {lane}</option>)}</select></label>
        <label className={detailStyles.recentSelect}><span className={detailStyles.srOnly}>{t('common.status')}</span><select aria-label={t('common.status')} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">{t('live.allStatuses')}</option><option value="complete">{t('common.complete')}</option><option value="processing">{t('common.processing')}</option></select></label>
        {(searchTerm || laneFilter || statusFilter !== 'all') && <button type="button" className={detailStyles.clearFilters} onClick={() => { setSearchTerm(''); setLaneFilter(''); setStatusFilter('all'); }}><Icon name="clear"/>{t('live.clearFilters')}</button>}
        <span className={detailStyles.recentCount}>{t('live.showing')} {Math.min(filteredRows.length, 50)} {t('live.from')} {filteredRows.length} {t('live.records')}</span>
        </div>
      </div>
      <VehicleTransactionTable
        rows={filteredRows}
        loading={dashboard.loading}
        limit={50}
        activeRowId={selectedVehicle?.id}
        highlightRowId={highlightVehicleId}
        onRowClick={(row) => openVehicleDetail(row.id)}
        emptyMessage={t('common.noData')}
        loadingMessage={t('common.loading')}
        ariaLabel={t('live.recentVehicles')}
      />
    </article>

    {detailVehicle && <TransactionDetailDialog
      vehicle={detailVehicle}
      stages={stages}
      token={token}
      isLive={detailVehicle.id === latestVehicle?.id && followLive}
      onClose={closeVehicleDetail}
      onPrevious={() => moveVehicleDetail(-1)}
      onNext={() => moveVehicleDetail(1)}
      hasPrevious={rows.findIndex((row) => row.id === detailVehicle.id) > 0}
      hasNext={rows.findIndex((row) => row.id === detailVehicle.id) < rows.length - 1}
    />}
  </section>;
}
