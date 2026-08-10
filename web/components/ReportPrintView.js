import { useEffect, useRef, useState } from 'react';
import { exportReportTransactions, fetchVehicleClassSummary, normalizeTransaction, readReportFilters } from '../lib/dashboardApi';
import { fetchConfiguredLanes } from '../lib/settingsApi';
import { formatNumber, useLanguage } from '../lib/i18n';
import { DesignButton, DesignField, PageHeader, StateMessage } from './DesignSystemPrimitives';
import VehicleTransactionTable from './VehicleTransactionTable';
import TransactionDetailDialog, { buildTransactionStages } from './TransactionDetailDialog';
import PrintReportChrome from './PrintReportChrome';
import styles from '../styles/ReportPrintView.module.css';

const DEFAULT_RANGE = {
  startDate: '', startTime: '00:00', stopDate: '', stopTime: '23:59',
  lane: '', plate: '', province: '', typeCar: '', detailedClassCode: '', vehicleClassFilter: '', dataStatus: '',
};

function localDate() {
  const date = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function backendStatus(value) {
  return value === 'complete' ? 'lpr_complete' : value === 'incomplete' ? 'lpr_incomplete' : value === 'notRead' ? 'lpr_not_read' : '';
}

function classOptionLabel(item, lang) {
  const name = lang === 'th' ? item.nameTh || item.name : item.name;
  const code = item.code || item.legacyCode;
  return code ? `${name} (${code})` : name;
}

function readPrintRequest() {
  const fallback = { range: readReportFilters({ ...DEFAULT_RANGE, startDate: localDate(), stopDate: localDate() }), statusFilter: 'all', qualityFilter: '', selectedIds: [], autoPrint: false };
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem('3d-report-print-request') || 'null');
    if (!stored || typeof stored !== 'object') return fallback;
    return {
      ...fallback,
      ...stored,
      range: { ...fallback.range, ...(stored.range || {}) },
      selectedIds: Array.isArray(stored.selectedIds) ? stored.selectedIds.map(String) : [],
      autoPrint: stored.autoPrint === true,
    };
  } catch (error) {
    return fallback;
  }
}

export default function ReportPrintView({ token, onBack }) {
  const { t, lang } = useLanguage();
  const [request] = useState(readPrintRequest);
  const [autoPrint] = useState(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autoprint') === '1') return true;
    return request.autoPrint === true;
  });
  const autoPrintTriggered = useRef(false);
  const [range, setRange] = useState(request.range);
  const [statusFilter, setStatusFilter] = useState(request.statusFilter);
  const [qualityFilter, setQualityFilter] = useState(request.qualityFilter);
  const [configuredLanes, setConfiguredLanes] = useState([]);
  const [classOptions, setClassOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [state, setState] = useState({ loading: true, error: '', items: [] });

  useEffect(() => {
    const controller = new AbortController();
    fetchConfiguredLanes(token, controller.signal).then(setConfiguredLanes).catch((error) => {
      if (error.name !== 'AbortError') setConfiguredLanes([]);
    });
    return () => controller.abort();
  }, [token]);

  async function load(nextRange = range, nextStatus = statusFilter, nextQuality = qualityFilter) {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const [result, classes] = await Promise.all([
        exportReportTransactions({
          token,
          ...nextRange,
          pageSize: 200,
          status: nextQuality,
          lprStatus: backendStatus(nextStatus),
          transactionStatus: nextRange.dataStatus,
        }),
        fetchVehicleClassSummary({ token, ...nextRange }).catch(() => null),
      ]);
       setRange(nextRange);
       setSelected(null);
       setClassOptions(classes?.details || []);
       setState({ loading: false, error: '', items: result.items || [] });
    } catch (error) {
      setState({ loading: false, error: error.message || t('common.dataError'), items: [] });
    }
  }

  useEffect(() => {
    load(request.range, request.statusFilter, request.qualityFilter);
  }, [token]);

  useEffect(() => {
    if (!autoPrint || state.loading || state.error || !state.items.length || autoPrintTriggered.current) return undefined;
    autoPrintTriggered.current = true;
    const firstFrame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.print());
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [autoPrint, state.loading, state.error, state.items.length]);

  const rows = state.items.map((item) => normalizeTransaction(item, lang));
  const detailIndex = selected ? rows.findIndex((row) => row.id === selected.id) : -1;

  function updateRange(key, value) {
    setRange((current) => ({ ...current, [key]: value }));
  }

  function runSearch(nextRange = range) {
    if (typeof window !== 'undefined') window.sessionStorage.setItem('3d-report-print-request', JSON.stringify({ range: nextRange, statusFilter, qualityFilter, selectedIds: [], autoPrint: false }));
    load(nextRange, statusFilter, qualityFilter);
  }

  function clearFilters() {
    const nextRange = { ...range, startDate: localDate(), startTime: '00:00', stopDate: localDate(), stopTime: '23:59', lane: '', plate: '', province: '', typeCar: '', detailedClassCode: '', vehicleClassFilter: '', dataStatus: '' };
    runSearch(nextRange);
  }

  return <section className={styles.workspace} data-print-document="prepared-transaction-report" data-print-orientation="landscape">
    <div className={styles.screenOnly}>
      <PageHeader
        className={styles.pageHeader}
        eyebrow={t('reports.printEyebrow')}
        title={t('reports.printTitle')}
        subtitle={t('reports.printSubtitle')}
        actions={<>
          <DesignButton icon="chevronLeft" onClick={onBack}>{t('reports.backToReport')}</DesignButton>
          <DesignButton variant="primary" icon="print" onClick={() => window.print()} disabled={state.loading || !rows.length}>{t('reports.printNow')}</DesignButton>
        </>}
      />
      <div className={styles.filterPanel}>
        <DesignField label={t('reports.startDate')}><input type="date" value={range.startDate} onChange={(event) => updateRange('startDate', event.target.value)}/></DesignField>
        <DesignField label={t('reports.startTime')}><input type="time" value={range.startTime} onChange={(event) => updateRange('startTime', event.target.value)}/></DesignField>
        <DesignField label={t('reports.stopDate')}><input type="date" value={range.stopDate} onChange={(event) => updateRange('stopDate', event.target.value)}/></DesignField>
        <DesignField label={t('reports.stopTime')}><input type="time" value={range.stopTime} onChange={(event) => updateRange('stopTime', event.target.value)}/></DesignField>
        <DesignField label={t('reports.lane')}><select value={range.lane} onChange={(event) => updateRange('lane', event.target.value)}><option value="">{t('reports.allLanes')}</option>{configuredLanes.map((lane) => <option key={lane} value={lane}>{lane}</option>)}</select></DesignField>
        <DesignField label={t('reports.plate')}><input value={range.plate} onChange={(event) => updateRange('plate', event.target.value)}/></DesignField>
        <DesignField label={t('reports.province')}><input value={range.province} onChange={(event) => updateRange('province', event.target.value)}/></DesignField>
        <DesignField label={t('overview.vehicleClass')}><select value={range.vehicleClassFilter} onChange={(event) => { const selectedClass = classOptions.find((item) => item.key === event.target.value); setRange({ ...range, vehicleClassFilter: event.target.value, typeCar: selectedClass?.source === 'legacy' ? selectedClass.legacyCode : '', detailedClassCode: selectedClass?.source === 'detailed' ? selectedClass.code : '' }); }}><option value="">{t('common.all')}</option>{classOptions.map((item) => <option key={item.key} value={item.key}>{classOptionLabel(item, lang)}</option>)}</select></DesignField>
        <DesignField label={t('common.status')}><select value={range.dataStatus} onChange={(event) => updateRange('dataStatus', event.target.value)}><option value="">{t('common.all')}</option><option value="complete">{t('transactions.complete')}</option><option value="needs_review">{t('transactions.needsReview')}</option></select></DesignField>
        <DesignButton variant="primary" icon="search" onClick={() => runSearch()} disabled={state.loading}>{state.loading ? t('common.loading') : t('common.search')}</DesignButton>
        <DesignButton icon="clear" onClick={clearFilters} disabled={state.loading}>{t('common.clearFilters')}</DesignButton>
      </div>
      <div className={styles.controlPanel}>
        <div><span>{t('reports.printTable')}</span><p>{t('reports.printSubtitle')}</p></div>
        <div><span>{t('reports.printDetail')}</span><p>{t('transactions.clickRow')}</p></div>
        <div className={styles.printMeta}><strong>{formatNumber(rows.length, lang)} {t('reports.records')}</strong><span>{range.startDate} {range.startTime} — {range.stopDate} {range.stopTime}</span></div>
      </div>
    </div>

    {state.error && <div className={styles.screenOnly}><StateMessage kind="error" icon="circleX" title={t('common.dataError')}>{state.error}</StateMessage></div>}
    {state.loading && <div className={`${styles.loading} ${styles.screenOnly}`}>{t('reports.printLoading')}</div>}
    {!state.loading && !state.error && !rows.length && <div className={`${styles.empty} ${styles.screenOnly}`}>{t('reports.printEmpty')}</div>}

    {!state.loading && !state.error && rows.length > 0 && <div className={styles.printOutput}>
      <section className={styles.tableSection}>
        <PrintReportChrome code="RPT-3D-PREPARED" eyebrow={t('reports.printEyebrow')} title={t('reports.printTitle')} subtitle={t('reports.printSubtitle')} agency={t('brand.department')} system={t('brand.system')}
          meta={[
            { label: t('reports.selectedRange'), value: `${range.startDate} ${range.startTime} - ${range.stopDate} ${range.stopTime}` },
            { label: t('reports.lane'), value: range.lane || t('reports.allLanes') },
            { label: t('reports.records'), value: formatNumber(rows.length, lang) },
          ]}
          legend={[{ tone: 'success', label: t('transactions.complete') }, { tone: 'warning', label: t('transactions.needsReview') }]}/>
        <div className={styles.printHeading}><span>{t('reports.printTable')}</span><h2>{t('statistics.trafficTitle')}</h2><p>{range.startDate} {range.startTime} — {range.stopDate} {range.stopTime}</p></div>
        <VehicleTransactionTable rows={rows} onRowClick={setSelected} ariaLabel={t('transactions.caption')} />
      </section>
    </div>}

    {selected && <div className={styles.detailHost}>
      <TransactionDetailDialog
        vehicle={selected}
        stages={buildTransactionStages(selected, t)}
        token={token}
        isLive={false}
        onClose={() => setSelected(null)}
        onPrevious={() => detailIndex > 0 && setSelected(rows[detailIndex - 1])}
        onNext={() => detailIndex >= 0 && detailIndex < rows.length - 1 && setSelected(rows[detailIndex + 1])}
        hasPrevious={detailIndex > 0}
        hasNext={detailIndex >= 0 && detailIndex < rows.length - 1}
      />
    </div>}
  </section>;
}
