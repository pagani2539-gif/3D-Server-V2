import { useEffect, useMemo, useState } from 'react';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import { fetchDashboardData, normalizeTransaction } from '../lib/dashboardApi';
import TransactionsView from './TransactionsView';
import styles from '../styles/AppShell.module.css';

const navItems = [
  { key: 'overview', icon: '⌂' },
  { key: 'live', icon: '◉' },
  { key: 'transactions', icon: '▦' },
  { key: 'reports', icon: '▥' },
  { key: 'devices', icon: '⌁' },
  { key: 'notifications', icon: '!' },
];

function StatCard({ label, value, detail, tone = 'neutral' }) {
  return (
    <div className={`${styles.statCard} ${styles[tone]}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}

export default function AppShell({ onSignOut, token }) {
  const { t } = useLanguage();
  const [activeKey, setActiveKey] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dashboard, setDashboard] = useState({ loading: true, error: '', transactions: [], stations: [], lanes: [], alerts: 0, refreshedAt: null });

  async function loadDashboard(signal) {
    setDashboard((current) => ({ ...current, loading: true, error: '' }));
    try {
      const data = await fetchDashboardData(token, signal);
      setDashboard({ loading: false, error: '', ...data });
    } catch (error) {
      if (error.name !== 'AbortError') setDashboard((current) => ({ ...current, loading: false, error: t('common.dataError') }));
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    const timer = window.setInterval(() => loadDashboard(), 30000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [token]);

  const transactions = useMemo(() => dashboard.transactions.map(normalizeTransaction).slice(0, 6), [dashboard.transactions]);
  const stationRows = useMemo(() => {
    const map = new Map();
    dashboard.transactions.forEach((item) => {
      const key = item.stationId || item.station || `Lane ${item.lane || '—'}`;
      if (!map.has(key)) map.set(key, { name: key, lane: item.lane || '—' });
    });
    return [...map.values()].slice(0, 4);
  }, [dashboard.transactions]);
  const refreshedAt = dashboard.refreshedAt ? dashboard.refreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';

  return (
    <div className={styles.shell}>
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandMark}>3D</div>
          <div>
            <strong>{t('brand.department')}</strong>
            <span>{t('brand.system')}</span>
          </div>
        </div>

        <nav className={styles.nav} aria-label="Primary navigation">
          <p className={styles.navLabel}>{t('dashboard.title')}</p>
          {navItems.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`${styles.navItem} ${activeKey === item.key ? styles.navItemActive : ''}`}
              onClick={() => { setActiveKey(item.key); setSidebarOpen(false); }}
            >
              <span className={styles.navIcon} aria-hidden="true">{item.icon}</span>
              <span>{t(`nav.${item.key}`)}</span>
            </button>
          ))}
          <p className={styles.navLabel}>{t('nav.administration')}</p>
          <button type="button" className={styles.navItem} onClick={() => setSidebarOpen(false)}>
            <span className={styles.navIcon} aria-hidden="true">⚙</span>
            <span>{t('nav.settings')}</span>
          </button>
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.connectionStatus}><span />{t('dashboard.systemReady')}</div>
          <button type="button" className={styles.signOut} onClick={onSignOut}>{t('common.signOut')}</button>
        </div>
      </aside>

      {sidebarOpen && <button type="button" aria-label={t('common.close')} className={styles.backdrop} onClick={() => setSidebarOpen(false)} />}

      <main className={styles.main}>
        <header className={styles.header}>
          <button type="button" className={styles.menuButton} onClick={() => setSidebarOpen(true)} aria-label="Open navigation">☰</button>
          <div className={styles.breadcrumb}><span>{t('brand.system')}</span><b>/</b><strong>{t(`nav.${activeKey}`)}</strong></div>
          <div className={styles.headerActions}>
            <div className={styles.livePill}><span />{t('common.online')}</div>
            <LanguageSwitch />
            <button type="button" className={styles.userButton} aria-label="User menu"><span className={styles.userAvatar}>OP</span><span className={styles.userName}>Operator</span></button>
          </div>
        </header>

        {activeKey === 'transactions' ? <section className={styles.content}><TransactionsView token={token} /></section> : <section className={styles.content}>
          <div className={styles.pageIntro}>
            <div>
              <p className={styles.eyebrow}>{t('dashboard.eyebrow')}</p>
              <h1>{activeKey === 'live' ? t('dashboard.liveTitle') : t('dashboard.title')}</h1>
              <p>{activeKey === 'live' ? t('dashboard.liveSubtitle') : t('dashboard.subtitle')}</p>
            </div>
            <div className={styles.introActions}><span className={styles.updatedAt}>{t('common.lastUpdated')} {refreshedAt}</span><button type="button" className={styles.primaryAction} onClick={() => loadDashboard()}>{t('common.refresh')} <span>↻</span></button></div>
          </div>

          <div className={styles.statsGrid}>
            <StatCard label={t('dashboard.activeStations')} value={dashboard.stations.length || '—'} detail={dashboard.loading ? t('common.loading') : t('common.online')} tone="positive" />
            <StatCard label={t('dashboard.vehiclesToday')} value={dashboard.transactions.length ? dashboard.transactions.length.toLocaleString() : '—'} detail={dashboard.loading ? t('common.loading') : t('common.today')} tone="accent" />
            <StatCard label={t('dashboard.lanesOnline')} value={dashboard.lanes.length || '—'} detail={dashboard.loading ? t('common.loading') : t('common.lastUpdated') + ' ' + refreshedAt} tone="neutral" />
            <StatCard label={t('dashboard.alerts')} value={dashboard.loading ? '—' : dashboard.alerts} detail={dashboard.alerts ? t('dashboard.alerts') : t('dashboard.systemReady')} tone="warning" />
          </div>

          {dashboard.error && <div className={styles.dataError} role="alert"><span>{dashboard.error}</span><button type="button" onClick={() => loadDashboard()}>{t('common.retry')}</button></div>}

          <div className={styles.dashboardGrid}>
            <section className={styles.panel}>
              <div className={styles.panelHeader}><div><p className={styles.eyebrow}>{t('dashboard.latest')}</p><h2>{t('dashboard.transactions')}</h2></div><button type="button" className={styles.textAction}>{t('common.viewAll')} →</button></div>
              <div className={styles.transactionList}>
                {dashboard.loading && <div className={styles.emptyState}>{t('common.loading')}</div>}
                {!dashboard.loading && !dashboard.error && transactions.length === 0 && <div className={styles.emptyState}>{t('common.noData')}</div>}
                {!dashboard.loading && transactions.map((row) => <div className={styles.transactionRow} key={row.id}><div className={styles.vehicleThumb}>3D</div><div className={styles.transactionMain}><strong>{row.plate}</strong><span>{row.station} / Lane {row.lane}</span></div><span className={styles.dimensions}>{row.dimensions} m</span><time>{row.timestamp ? new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</time><span className={styles.rowStatus}>{row.hasPcd ? t('dashboard.live') : '—'}</span></div>)}
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}><div><p className={styles.eyebrow}>{t('dashboard.stationHealth')}</p><h2>{t('dashboard.activeStations')}</h2></div><span className={styles.statusBadge}>{t('common.online')}</span></div>
              <div className={styles.stationList}>
                {!dashboard.loading && stationRows.length === 0 && <div className={styles.emptyState}>{t('common.noData')}</div>}
                {stationRows.map((station) => <div className={styles.stationRow} key={station.name}><span className={styles.stationDot} /><div><strong>{station.name}</strong><span>Lane {station.lane}</span></div><b>{t('dashboard.live')}</b></div>)}
              </div>
            </section>
          </div>
        </section>}
      </main>
    </div>
  );
}
