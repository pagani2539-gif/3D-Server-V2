import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import io from 'socket.io-client';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import { fetchDashboardData, fetchSystemHealth, readStatisticsFilters, todayInputWindow, writeStatisticsFilters } from '../lib/dashboardApi';
import AppIcon from './AppIcon';
import styles from '../styles/AppShell.module.css';

function LazyViewLoading() {
  const { t } = useLanguage();
  return <div className={styles.viewLoading} role="status" aria-live="polite">{t('common.loading')}</div>;
}

const TransactionsView = dynamic(() => import('./TransactionsView'), { loading: LazyViewLoading });
const OperationsDashboard = dynamic(() => import('./OperationsDashboard'), { ssr: false, loading: LazyViewLoading });
const OverviewDashboard = dynamic(() => import('./OverviewDashboard'), { loading: LazyViewLoading });
const ReportsHub = dynamic(() => import('./ReportsHub'), { loading: LazyViewLoading });
const ReportPrintView = dynamic(() => import('./ReportPrintView'), { loading: LazyViewLoading });
const OperationsUtilityView = dynamic(() => import('./OperationsUtilityView'), { loading: LazyViewLoading });
const SystemSettingsView = dynamic(() => import('./SystemSettingsView'), { loading: LazyViewLoading });

const navItems = [
  { key: 'overview', icon: 'overview' },
  { key: 'live', icon: 'live' },
  { key: 'transactions', icon: 'truck' },
  { key: 'reports', icon: 'report' },
  { key: 'printReports', icon: 'print' },
  { key: 'devices', icon: 'device' },
  { key: 'notifications', icon: 'bell' },
];

function NavIcon({ name }) {
  return <AppIcon name={name} size={17}/>;
}

function initialActiveKey() {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('print') === '1') return 'printReports';
    if (params.get('report')) return 'reports';
    const view = params.get('view');
    if (['overview', 'live', 'transactions', 'reports', 'printReports', 'devices', 'notifications', 'settings'].includes(view)) return view;
  }
  return 'live';
}

export default function AppShell({ onSignOut, token }) {
  const { t } = useLanguage();
  const [activeKey, setActiveKey] = useState(initialActiveKey);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [overviewFilters, setOverviewFilters] = useState(() => readStatisticsFilters(todayInputWindow()));
  const [transactionRequest, setTransactionRequest] = useState(null);
  const [utilityRequest, setUtilityRequest] = useState(null);
  const activeKeyRef = useRef(activeKey);
  const refreshTimer = useRef(null);
  const [socketConnected, setSocketConnected] = useState(null);
  const [dashboard, setDashboard] = useState({ loading: true, refreshing: true, error: '', transactions: [], stations: [], lanes: [], alerts: 0, overviewSummary: null, overviewDashboardSummary: null, vehicleClassSummary: null, systemHealth: null, refreshedAt: null, filters: todayInputWindow() });
  const healthStatus = dashboard.systemHealth?.overall || 'unknown';
  const healthToneClass = healthStatus === 'healthy' ? styles.healthHealthy : healthStatus === 'degraded' ? styles.healthDegraded : styles.healthUnknown;

  activeKeyRef.current = activeKey;

  async function loadDashboard(signal, filters = overviewFilters) {
    setDashboard((current) => ({ ...current, loading: current.transactions.length === 0, refreshing: true, error: '' }));
    try {
      const [data, systemHealth] = await Promise.all([
        fetchDashboardData(token, signal, filters),
        fetchSystemHealth({ token, signal }).catch(() => null),
      ]);
      setDashboard({ loading: false, refreshing: false, error: '', ...data, systemHealth, filters });
    } catch (error) {
      if (error.name !== 'AbortError') setDashboard((current) => ({ ...current, loading: false, refreshing: false, error: t('common.dataError') }));
    }
  }

  useEffect(() => {
    if (activeKey === 'notifications') return undefined;
    const controller = new AbortController();
    loadDashboard(controller.signal, overviewFilters);
    return () => controller.abort();
  }, [activeKey, token]);

  useEffect(() => {
    function closeTransientMenus(event) {
      if (event.key !== 'Escape') return;
      setSidebarOpen(false);
      setProfileOpen(false);
    }
    document.addEventListener('keydown', closeTransientMenus);
    return () => document.removeEventListener('keydown', closeTransientMenus);
  }, []);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3210';
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || (apiUrl.startsWith('/')
      ? `${window.location.protocol}//${window.location.hostname}:3210`
      : apiUrl);
    const socket = io(socketUrl);
    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleConnectError = () => setSocketConnected(false);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    const handleTransactionChange = () => {
      if (refreshTimer.current) return;
      refreshTimer.current = setTimeout(() => {
        refreshTimer.current = null;
        if (activeKeyRef.current !== 'live') return;
        loadDashboard(undefined, overviewFilters);
      }, 750);
    };

    socket.on('station', handleTransactionChange);
    return () => {
      socket.off('station', handleTransactionChange);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.close();
      setSocketConnected(null);
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, [token, overviewFilters]);

  function selectKey(nextKey) {
    setActiveKey(nextKey);
    setSidebarOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextKey !== 'reports') url.searchParams.delete('report');
      if (nextKey === 'printReports') url.searchParams.set('print', '1');
      else url.searchParams.delete('print');
      url.searchParams.set('view', nextKey);
      window.history.replaceState({}, '', url);
    }
  }

  function handleOverviewRefresh(filters) {
    const nextFilters = filters || overviewFilters;
    setOverviewFilters(nextFilters);
    writeStatisticsFilters(nextFilters, { view: 'overview' });
    loadDashboard(undefined, nextFilters);
  }

  function handleNavigate(nextKey, request) {
    selectKey(nextKey);
    if (nextKey === 'transactions' && request) setTransactionRequest({ ...request, requestId: Date.now() });
    if (nextKey === 'notifications' && request) setUtilityRequest({ ...request, requestId: Date.now() });
  }

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>{t('common.skipToContent')}</a>
      <aside id="primary-navigation" aria-label={t('common.openNavigation')} className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandMark}>3D</div>
          <div>
            <strong>{t('brand.department')}</strong>
            <span>{t('brand.system')}</span>
          </div>
        </div>

        <nav className={styles.nav} aria-label={t('common.openNavigation')}>
          <p className={styles.navLabel}>{t('dashboard.title')}</p>
          {navItems.map((item) => (
            <button
              type="button"
              key={item.key}
              className={`${styles.navItem} ${activeKey === item.key ? styles.navItemActive : ''}`}
              aria-current={activeKey === item.key ? 'page' : undefined}
              onClick={() => selectKey(item.key)}
            >
              <span className={styles.navIcon}><NavIcon name={item.icon}/></span>
              <span>{t(`nav.${item.key}`)}</span>
            </button>
          ))}
          <p className={styles.navLabel}>{t('nav.administration')}</p>
          <button type="button" className={`${styles.navItem} ${activeKey === 'settings' ? styles.navItemActive : ''}`} aria-current={activeKey === 'settings' ? 'page' : undefined} onClick={() => selectKey('settings')}>
            <span className={styles.navIcon}><NavIcon name="settings"/></span>
            <span>{t('nav.settings')}</span>
          </button>
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={`${styles.connectionStatus} ${healthToneClass}`}><AppIcon name={healthStatus === 'healthy' ? 'circleCheck' : 'info'} size={14}/><span />{healthStatus === 'healthy' ? t('common.online') : healthStatus === 'degraded' ? t('common.degraded') : t('common.unknown')}</div>
          <button type="button" className={styles.signOut} onClick={onSignOut}><AppIcon name="logout" size={15}/> {t('common.signOut')}</button>
        </div>
      </aside>

      {sidebarOpen && <button type="button" aria-label={t('common.close')} className={styles.backdrop} onClick={() => setSidebarOpen(false)} />}

      <main id="main-content" tabIndex="-1" className={`${styles.main} ${activeKey === 'live' ? styles.liveMain : ''}`}>
        <div className={styles.systemBar}><span>DOH · 3D VEHICLE INTELLIGENCE</span><div><b>{t('common.station')} 28</b><AppIcon name={dashboard.systemHealth?.overall === 'healthy' ? 'circleCheck' : 'info'} size={14}/>{dashboard.systemHealth?.overall === 'healthy' ? t('common.online') : dashboard.systemHealth?.overall === 'degraded' ? t('common.degraded') : t('common.unknown')}</div></div>
        <header className={styles.header}>
          <button type="button" className={styles.menuButton} onClick={() => setSidebarOpen(true)} aria-label={t('common.openNavigation')} aria-controls="primary-navigation" aria-expanded={sidebarOpen}><AppIcon name="menu" size={20}/></button>
          <div className={styles.breadcrumb}><span>{t('brand.system')}</span><b>/</b><strong>{t(`nav.${activeKey}`)}</strong></div>
          <div className={styles.headerActions}>
             <div className={`${styles.livePill} ${healthToneClass}`}><AppIcon name={healthStatus === 'healthy' ? 'circleCheck' : 'info'} size={14}/>{healthStatus === 'healthy' ? t('common.online') : healthStatus === 'degraded' ? t('common.degraded') : t('common.unknown')}</div>
            <LanguageSwitch />
            <div className={styles.profileMenu}><button type="button" className={styles.userButton} aria-label={t('common.userMenu')} aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}><span className={styles.userAvatar}><AppIcon name="user" size={16}/></span><span className={styles.userName}>{t('profile.operator')}</span></button>{profileOpen && <div className={styles.profileDropdown}><strong>{t('profile.operator')}</strong><span>{t('profile.operator')}</span><button type="button" onClick={() => { selectKey('settings'); setProfileOpen(false); }}><AppIcon name="settings" size={15}/> {t('profile.accountSettings')}</button><button type="button" onClick={onSignOut}><AppIcon name="logout" size={15}/> {t('common.signOut')}</button></div>}</div>
          </div>
        </header>

        <section className={styles.content}>
          {activeKey === 'overview' && <OverviewDashboard dashboard={dashboard} filters={overviewFilters} onRefresh={handleOverviewRefresh} onNavigate={handleNavigate} token={token}/>}
          {activeKey === 'live' && <OperationsDashboard dashboard={dashboard} onRefresh={() => loadDashboard()} onNavigate={handleNavigate} token={token}/>}
          {activeKey === 'transactions' && <TransactionsView token={token} request={transactionRequest}/>}
          {activeKey === 'reports' && <ReportsHub token={token}/>}
          {activeKey === 'printReports' && <ReportPrintView token={token} onBack={() => selectKey('reports')}/>}
          {(activeKey === 'devices' || activeKey === 'notifications') && <OperationsUtilityView activeKey={activeKey} dashboard={dashboard} socketConnected={socketConnected} onRefresh={() => loadDashboard()} onNavigate={handleNavigate} request={utilityRequest} token={token}/>}
          {activeKey === 'settings' && <SystemSettingsView token={token}/>}
        </section>
      </main>
    </div>
  );
}
