import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../lib/i18n';
import { normalizeTransaction, searchReportTransactions, todayInputWindow } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import TransactionDetailDialog, { buildTransactionStages } from './TransactionDetailDialog';
import VehicleTransactionTable from './VehicleTransactionTable';
import AppIcon from './AppIcon';
import ActionFeedback from './ActionFeedback';
import PrintReportChrome from './PrintReportChrome';
import { DesignButton, DesignField, MetricCard, PageHeader, StateMessage } from './DesignSystemPrimitives';
import styles from '../styles/TransactionsView.module.css';

export default function TransactionsView({ token, transactionRevision = 0, request = null }) {
  const { t, lang } = useLanguage();
  const [startDate, setStartDate] = useState(() => todayInputWindow().startDate);
  const [stopDate, setStopDate] = useState(() => todayInputWindow().stopDate);
  const [lane, setLane] = useState('');
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [appliedFilters, setAppliedFilters] = useState({ query: '', status: 'all' });
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [reloadRevision, setReloadRevision] = useState(0);
  const [pageInfo, setPageInfo] = useState({ total: 0, totalPages: 0 });
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState({ loading: true, error: '', success: false });
  const [hasNewData, setHasNewData] = useState(false);
  const loadRequestRef = useRef({ id: 0, controller: null });
  const seenTransactionRevisionRef = useRef(transactionRevision);
  const todayDateRef = useRef(todayInputWindow().startDate);

  useEffect(() => {
    if (!request) return;
    setSelected(null);
    if (request.startDate) setStartDate(request.startDate);
    if (request.stopDate) setStopDate(request.stopDate);
    setLane(request.lane === undefined || request.lane === null ? '' : String(request.lane));
    const nextStatus = request.status || 'all';
    const nextQuery = request.query || '';
    setStatusFilter(nextStatus);
    setQuery(nextQuery);
    setAppliedFilters({ query: nextQuery, status: nextStatus });
    setPage(1);
  }, [request?.requestId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  const loadTransactions = useCallback(async (nextPage = 1) => {
    const requestId = loadRequestRef.current.id + 1;
    loadRequestRef.current.controller?.abort();
    const controller = new AbortController();
    loadRequestRef.current = { id: requestId, controller };
    setHasNewData(false);
    setStatus({ loading: true, error: '', success: false });
    try {
      const statusMap = { complete: 'complete', review: 'processing', waiting: 'waiting' };
      const result = await searchReportTransactions({
        token,
        startDate,
        stopDate,
        lane,
        page: nextPage,
        pageSize: 50,
        search: appliedFilters.query,
        status: statusMap[appliedFilters.status] || '',
        signal: controller.signal,
      });
      if (loadRequestRef.current.id !== requestId) return;
      setItems(Array.isArray(result?.items) ? result.items : []);
      setPageInfo({
        total: Number(result?.total || 0),
        totalPages: Number(result?.totalPages || 0),
      });
      setPage(Number(result?.page || nextPage));
      setStatus({ loading: false, error: '', success: true });
    } catch (error) {
      if (error?.name !== 'AbortError' && loadRequestRef.current.id === requestId) {
        setStatus({ loading: false, error: t('common.dataError'), success: false });
      }
    }
  }, [appliedFilters, lane, startDate, stopDate, t, token]);

  useEffect(() => {
    loadTransactions(page);
  }, [loadTransactions, page, reloadRevision]);

  useEffect(() => () => loadRequestRef.current.controller?.abort(), []);

  useEffect(() => {
    if (seenTransactionRevisionRef.current === transactionRevision) return;
    seenTransactionRevisionRef.current = transactionRevision;
    const today = todayInputWindow().startDate;
    const previousToday = todayDateRef.current;
    const dayChanged = previousToday !== today;
    todayDateRef.current = today;
    if (dayChanged && startDate === previousToday && stopDate === previousToday) {
      setStartDate(today);
      setStopDate(today);
      setPage(1);
      setHasNewData(false);
      return;
    }
    if (startDate !== today || stopDate !== today) return;
    if (page === 1) loadTransactions(1);
    else setHasNewData(true);
  }, [loadTransactions, page, startDate, stopDate, transactionRevision]);

  const normalizedItems = useMemo(() => items.map((item) => normalizeTransaction(item, lang)), [items, lang]);

  useEffect(() => {
    if (!request?.transactionId || !normalizedItems.length) return;
    const selectedTransaction = normalizedItems.find((row) => String(row.id) === String(request.transactionId));
    if (selectedTransaction) setSelected(selectedTransaction);
  }, [normalizedItems, request?.requestId, request?.transactionId]);

  const rows = normalizedItems;
  const total = pageInfo.total;

  const applyFilters = useCallback(() => {
    const nextFilters = { query: query.trim(), status: statusFilter };
    setAppliedFilters(nextFilters);
    setPage(1);
    setHasNewData(false);
    setReloadRevision((value) => value + 1);
  }, [query, statusFilter]);

  const changePage = useCallback((nextPage) => {
    if (status.loading || nextPage < 1 || (pageInfo.totalPages && nextPage > pageInfo.totalPages)) return;
    setPage(nextPage);
  }, [pageInfo.totalPages, status.loading]);

  const openRow = useCallback((row) => setSelected(row), []);
  const detailIndex = selected ? rows.findIndex((row) => row.id === selected.id) : -1;
  const detailStages = useMemo(() => buildTransactionStages(selected, t), [selected, t]);
  const openPrevious = useCallback(() => {
    if (detailIndex > 0) setSelected(rows[detailIndex - 1]);
  }, [detailIndex, rows]);
  const openNext = useCallback(() => {
    if (detailIndex >= 0 && detailIndex < rows.length - 1) setSelected(rows[detailIndex + 1]);
  }, [detailIndex, rows]);

  const statusOptions = [
    { value: 'all', label: t('transactions.allStatuses') },
    { value: 'complete', label: t('transactions.complete') },
    { value: 'review', label: t('transactions.needsReview') },
    { value: 'waiting', label: t('transactions.waiting') },
  ];
  const copy = {
    health: t('transactions.health'),
    clickRow: t('transactions.clickRow'), notDetected: t('transactions.notDetected'), ocrReady: t('transactions.ocrReady'), caption: t('transactions.caption'),
  };

  return (
    <section className={styles.page} data-print-document="transaction-list" data-print-orientation="landscape">
      <PageHeader className={styles.intro} eyebrow={t('transactions.eyebrow')} title={t('transactions.title')} subtitle={t('transactions.subtitle')} actions={<>
        <DesignButton icon="print" onClick={() => window.print()}>{t('common.printPdf')}</DesignButton>
        {hasNewData && <DesignButton icon="refresh" onClick={() => setPage(1)}>{t('transactions.newDataAvailable')}</DesignButton>}
        <DesignButton variant="primary" icon="refresh" onClick={() => loadTransactions(page)} disabled={status.loading} aria-busy={status.loading}>{status.loading ? t('common.loading') : t('common.refresh')}</DesignButton>
      </>} />
      <PrintReportChrome code="RPT-3D-TRANSACTIONS" eyebrow={t('transactions.eyebrow')} title={t('transactions.reportTitle')} subtitle={t('transactions.subtitle')} agency={t('brand.department')} system={t('brand.system')}
        meta={[
          { label: t('reports.selectedRange'), value: `${startDate} - ${stopDate}` },
          { label: t('transactions.lane'), value: lane || t('transactions.allLanesPrint') },
          { label: t('transactions.results'), value: total.toLocaleString(lang === 'th' ? 'th-TH' : 'en-US') },
        ]}
        legend={[{ tone: 'success', label: t('transactions.complete') }, { tone: 'warning', label: t('transactions.needsReview') }, { tone: 'processing', label: t('transactions.waiting') }]}/>
      <ActionFeedback status={status.loading ? 'loading' : status.error ? 'error' : status.success ? 'success' : ''}>{status.loading ? t('common.updating') : status.error ? t('common.updateFailed') : status.success ? `${t('common.updated')} ${new Date().toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-US')}` : ''}</ActionFeedback>

      <div className={styles.summaryStrip} aria-live="polite">
        <MetricCard className={styles.summaryIntro} icon="database" label={copy.health} value={`${total.toLocaleString()} ${t('transactions.resultCount')}`} animatedValue={total} valueFormatter={(value) => `${Math.round(value).toLocaleString(lang === 'th' ? 'th-TH' : 'en-US')} ${t('transactions.resultCount')}`} />
      </div>

      <div className={styles.printHeading}><strong>{t('transactions.reportTitle')}</strong><span>{t('brand.department')} · {t('brand.system')}</span><small>{startDate} {lang === 'th' ? 'ถึง' : 'to'} {stopDate}{lane ? ` · Lane ${lane}` : ` · ${t('transactions.allLanesPrint')}`} · {total.toLocaleString()} {t('transactions.results')}</small></div>

      <div className={styles.filterBar} role="search">
        <DesignField label={t('transactions.startDate')}><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></DesignField>
        <DesignField label={t('transactions.stopDate')}><input type="date" value={stopDate} onChange={(event) => setStopDate(event.target.value)} /></DesignField>
        <DesignField label={t('transactions.lane')}><select value={lane} onChange={(event) => setLane(event.target.value)}><option value="">{t('transactions.allLanes')}</option>{configuredLanes.map((item) => <option key={item} value={item}>{item}</option>)}</select></DesignField>
        <DesignField label={t('transactions.status')}><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>{statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></DesignField>
        <DesignField className={styles.searchField} label={t('transactions.search')}><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('transactions.plate')} /></DesignField>
        <DesignButton variant="primary" icon="search" onClick={applyFilters} disabled={status.loading} aria-busy={status.loading}>{status.loading ? t('common.loading') : t('transactions.search')}</DesignButton>
      </div>

      {status.error && <StateMessage kind="error" icon="circleX" title={t('common.dataError')} action={<DesignButton icon="refresh" onClick={() => loadTransactions(page)}>{t('common.retry')}</DesignButton>}>{status.error}</StateMessage>}

      <div className={styles.resultMeta}><span>{total.toLocaleString()} {t('transactions.resultCount')} · {t('common.page')} {page} / {pageInfo.totalPages || 1}</span><span>{copy.clickRow}</span></div>
      <div className={styles.pagination} aria-label={t('transactions.resultCount')}>
        <DesignButton icon="chevronLeft" onClick={() => changePage(page - 1)} disabled={status.loading || page <= 1}>{t('common.previous')}</DesignButton>
        <span>{page} / {pageInfo.totalPages || 1}</span>
        <DesignButton icon="chevronRight" onClick={() => changePage(page + 1)} disabled={status.loading || !pageInfo.totalPages || page >= pageInfo.totalPages}>{t('common.next')}</DesignButton>
      </div>
      <VehicleTransactionTable
        rows={rows}
        loading={status.loading}
        onRowClick={openRow}
        emptyMessage={t('common.noData')}
        loadingMessage={t('common.loading')}
        ariaLabel={copy.caption}
      />
      <TransactionDetailDialog
        vehicle={selected}
        stages={detailStages}
        token={token}
        isLive={false}
        onClose={() => setSelected(null)}
        onPrevious={openPrevious}
        onNext={openNext}
        hasPrevious={detailIndex > 0}
        hasNext={detailIndex >= 0 && detailIndex < rows.length - 1}
      />
    </section>
  );
}
