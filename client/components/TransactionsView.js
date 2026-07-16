import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../lib/i18n';
import { fetchTransactions, normalizeTransaction, resolveAssetPath } from '../lib/dashboardApi';
import styles from '../styles/TransactionsView.module.css';

function initialDate(offset = 0) {
  const date = new Date(); date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function DetailPanel({ item, onClose }) {
  const { t } = useLanguage();
  if (!item) return null;
  const lpr = resolveAssetPath(item.pathImage);
  const pcd = resolveAssetPath(item.pathPCDImage || item.pathPCD);
  return (
    <div className={styles.detailBackdrop} role="presentation" onMouseDown={onClose}>
      <aside className={styles.detailPanel} role="dialog" aria-modal="true" aria-labelledby="transaction-detail-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className={styles.detailHeader}><div><p className={styles.detailEyebrow}>{t('transactions.detail')}</p><h2 id="transaction-detail-title">{item.license_plate || '—'}</h2></div><button type="button" className={styles.closeButton} onClick={onClose} aria-label={t('transactions.closeDetail')}>×</button></div>
        <div className={styles.detailGrid}><div><span>{t('transactions.vehicleId')}</span><strong>{item.id_vehicle || '—'}</strong></div><div><span>{t('transactions.province')}</span><strong>{item.province || '—'}</strong></div><div><span>{t('transactions.station')}</span><strong>{item.station || item.stationId || '—'}</strong></div><div><span>{t('transactions.lane')}</span><strong>{item.lane || '—'}</strong></div><div><span>{t('transactions.dimensions')}</span><strong>{[item.long, item.width, item.hight].map((value) => Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '—').join(' × ')}</strong></div><div><span>{t('transactions.time')}</span><strong>{item.timestamp || item.stamp ? new Date(item.timestamp || item.stamp).toLocaleString() : '—'}</strong></div></div>
        <div className={styles.mediaSection}><h3>{t('transactions.lpr')}</h3>{lpr ? <img src={lpr} alt={`${item.license_plate || 'Vehicle'} LPR`} /> : <div className={styles.noImage}>{t('transactions.noImage')}</div>}</div>
        <div className={styles.mediaSection}><h3>{t('transactions.pcd')}</h3>{pcd ? <img src={pcd} alt={`${item.license_plate || 'Vehicle'} PCD`} /> : <div className={styles.noImage}>{t('transactions.noImage')}</div>}</div>
      </aside>
    </div>
  );
}

export default function TransactionsView({ token }) {
  const { t } = useLanguage();
  const [startDate, setStartDate] = useState(initialDate(0));
  const [stopDate, setStopDate] = useState(initialDate(0));
  const [lane, setLane] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState({ loading: true, error: '' });

  async function loadTransactions() {
    setStatus({ loading: true, error: '' });
    try { setItems(await fetchTransactions({ token, startDate, stopDate, lane })); setStatus({ loading: false, error: '' }); }
    catch (error) { setStatus({ loading: false, error: t('common.dataError') }); }
  }

  useEffect(() => { loadTransactions(); }, []);

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return items.filter((item) => !text || [item.license_plate, item.id_vehicle, item.station, item.stationId, item.province].some((value) => String(value || '').toLowerCase().includes(text))).map(normalizeTransaction);
  }, [items, query]);

  return (
    <section className={styles.page}>
      <div className={styles.intro}><div><p className={styles.eyebrow}>{t('transactions.eyebrow')}</p><h1>{t('transactions.title')}</h1><p>{t('transactions.subtitle')}</p></div><button type="button" className={styles.refresh} onClick={loadTransactions}>{t('common.refresh')} ↻</button></div>
      <div className={styles.filterBar}><label><span>{t('transactions.startDate')}</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label><label><span>{t('transactions.stopDate')}</span><input type="date" value={stopDate} onChange={(event) => setStopDate(event.target.value)} /></label><label><span>{t('transactions.lane')}</span><select value={lane} onChange={(event) => setLane(event.target.value)}><option value="">{t('transactions.allLanes')}</option>{Array.from({ length: 24 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label><label className={styles.searchField}><span>{t('transactions.search')}</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('transactions.plate')} /></label><button type="button" className={styles.searchButton} onClick={loadTransactions}>{t('transactions.search')}</button></div>
      {status.error && <div className={styles.error} role="alert">{status.error}<button type="button" onClick={loadTransactions}>{t('common.retry')}</button></div>}
      <div className={styles.resultMeta}>{rows.length.toLocaleString()} {t('transactions.resultCount')}</div>
      <div className={styles.tableCard}><div className={styles.tableScroll}><table><thead><tr><th>{t('transactions.plate')}</th><th>{t('transactions.station')}</th><th>{t('transactions.lane')}</th><th>{t('transactions.type')}</th><th>{t('transactions.dimensions')}</th><th>{t('transactions.time')}</th><th>{t('transactions.status')}</th></tr></thead><tbody>{status.loading && <tr><td colSpan="7" className={styles.empty}>{t('common.loading')}</td></tr>}{!status.loading && !status.error && rows.length === 0 && <tr><td colSpan="7" className={styles.empty}>{t('common.noData')}</td></tr>}{!status.loading && rows.map((row) => <tr key={row.id} onClick={() => setSelected(items.find((item) => (item._id || item.id_vehicle || `${item.station || 'station'}-${item.timestamp || item.stamp}`) === row.id))}><td><strong>{row.plate}</strong></td><td>{row.station}</td><td>{row.lane}</td><td>{row.type}</td><td>{row.dimensions}</td><td>{row.timestamp ? new Date(row.timestamp).toLocaleString() : '—'}</td><td><span className={row.hasLpr && row.hasPcd ? styles.complete : styles.incomplete}>{row.hasLpr && row.hasPcd ? t('transactions.complete') : t('transactions.incomplete')}</span></td></tr>)}</tbody></table></div></div>
      <DetailPanel item={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
