import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import io from 'socket.io-client';
import { LanguageSwitch, useLanguage } from '../lib/i18n';
import { fetchDashboardData, fetchSystemHealth, readStatisticsFilters, todayInputWindow, writeStatisticsFilters } from '../lib/dashboardApi';
import { fetchStationConfig } from '../lib/settingsApi';
import { createLatestRefreshCoordinator } from '../lib/realtimeRefresh';
import AppIcon from './AppIcon';
import ThemeControl from './ThemeControl';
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

const DASHBOARD_VIEWS = new Set(['overview', 'live', 'devices']);
const DASHBOARD_TIMEOUT_MS = 15000;
const HEALTH_TIMEOUT_MS = 3000;
const LIVE_POLL_MS = 30000;
const OVERVIEW_POLL_MS = 60000;

function rangeIncludesDate(filters, date) {
  return Boolean(filters?.startDate && filters?.stopDate && filters.startDate <= date && filters.stopDate >= date);
}

async function fetchOptionalSystemHealth(token, signal) {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, HEALTH_TIMEOUT_MS);
  const abortFromParent = () => controller.abort();
  if (signal.aborted) controller.abort();
  else signal.addEventListener('abort', abortFromParent, { once: true });

  try {
    return await fetchSystemHealth({ token, signal: controller.signal });
  } catch (error) {
    if (signal.aborted && !timedOut) throw error;
    return null;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abortFromParent);
  }
}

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [overviewFilters, setOverviewFilters] = useState(() => readStatisticsFilters(todayInputWindow()));
  const [transactionRequest, setTransactionRequest] = useState(null);
  const [transactionRevision, setTransactionRevision] = useState(0);
  const [utilityRequest, setUtilityRequest] = useState(null);
  const activeKeyRef = useRef(activeKey);
  const overviewFiltersRef = useRef(overviewFilters);
  const refreshTimer = useRef(null);
  const refreshCoordinatorRef = useRef(null);
  const todayRef = useRef(todayInputWindow());
  const translationRef = useRef(t);
  const [socketConnected, setSocketConnected] = useState(null);
  const [stationConfig, setStationConfig] = useState(null);
  const [dashboard, setDashboard] = useState({ loading: true, refreshing: true, error: '', transactions: [], stations: [], lanes: [], alerts: 0, overviewSummary: null, overviewDashboardSummary: null, vehicleClassSummary: null, systemHealth: null, refreshedAt: null, filters: todayInputWindow() });
  activeKeyRef.current = activeKey;
  overviewFiltersRef.current = overviewFilters;
  translationRef.current = t;

  const loadDashboard = useCallback((filters = overviewFiltersRef.current) => {
    const snapshot = { ...filters };
    return refreshCoordinatorRef.current?.request(snapshot) || Promise.resolve(false);
  }, []);

  const refreshActiveDashboard = useCallback(() => {
    const currentView = activeKeyRef.current;
    if (!DASHBOARD_VIEWS.has(currentView)) return;
    loadDashboard(currentView === 'overview' ? overviewFiltersRef.current : todayInputWindow());
  }, [loadDashboard]);

  useEffect(() => {
    const controller = new AbortController();
    fetchStationConfig(token, controller.signal)
      .then((station) => setStationConfig(station || null))
      .catch((error) => {
        if (error.name !== 'AbortError') setStationConfig(null);
      });
    return () => controller.abort();
  }, [activeKey, token]);

  useEffect(() => {
    const coordinator = createLatestRefreshCoordinator({
      timeoutMs: DASHBOARD_TIMEOUT_MS,
      run: async (filters, signal) => {
        const [data, systemHealth] = await Promise.all([
          fetchDashboardData(token, signal, filters),
          fetchOptionalSystemHealth(token, signal),
        ]);
        return { data, systemHealth };
      },
      onStart: () => setDashboard((current) => ({ ...current, loading: current.transactions.length === 0, refreshing: true, error: '' })),
      onSuccess: ({ data, systemHealth }, filters) => setDashboard({ loading: false, refreshing: false, error: '', ...data, systemHealth, filters }),
      onError: () => setDashboard((current) => ({ ...current, loading: false, refreshing: false, error: translationRef.current('common.dataError') })),
    });
    refreshCoordinatorRef.current = coordinator;
    return () => {
      coordinator.dispose();
      if (refreshCoordinatorRef.current === coordinator) refreshCoordinatorRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    if (!DASHBOARD_VIEWS.has(activeKey)) return;
    loadDashboard(activeKey === 'overview' ? overviewFiltersRef.current : todayInputWindow());
  }, [activeKey, loadDashboard, token]);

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
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || (apiUrl.startsWith('/')
      ? `${window.location.protocol}//${window.location.hostname}:3210`
      : apiUrl);
    const socket = io(socketUrl, { query: { token } });
    const handleConnect = () => {
      setSocketConnected(true);
      refreshActiveDashboard();
      if (activeKeyRef.current === 'transactions') setTransactionRevision((value) => value + 1);
    };
    const handleDisconnect = () => setSocketConnected(false);
    const handleConnectError = () => setSocketConnected(false);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    const handleTransactionChange = () => {
      if (activeKeyRef.current === 'transactions') {
        if (refreshTimer.current) return;
        refreshTimer.current = setTimeout(() => {
          refreshTimer.current = null;
          if (activeKeyRef.current === 'transactions') setTransactionRevision((value) => value + 1);
        }, 750);
        return;
      }
      if (!DASHBOARD_VIEWS.has(activeKeyRef.current)) return;
      const today = todayInputWindow().startDate;
      if (activeKeyRef.current === 'overview' && !rangeIncludesDate(overviewFiltersRef.current, today)) return;
      if (refreshTimer.current) return;
      refreshTimer.current = setTimeout(() => {
        refreshTimer.current = null;
        refreshActiveDashboard();
      }, activeKeyRef.current === 'live' ? 750 : 5000);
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
  }, [refreshActiveDashboard, token]);

  useEffect(() => {
    let recoveryTimer = null;
    const scheduleRecovery = () => {
      if (document.visibilityState === 'hidden') return;
      if (recoveryTimer) clearTimeout(recoveryTimer);
      recoveryTimer = setTimeout(() => {
        recoveryTimer = null;
        refreshActiveDashboard();
        if (activeKeyRef.current === 'transactions') setTransactionRevision((value) => value + 1);
      }, 250);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleRecovery();
    };
    window.addEventListener('online', scheduleRecovery);
    window.addEventListener('focus', scheduleRecovery);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('online', scheduleRecovery);
      window.removeEventListener('focus', scheduleRecovery);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (recoveryTimer) clearTimeout(recoveryTimer);
    };
  }, [refreshActiveDashboard, token]);

  useEffect(() => {
    if (activeKey !== 'live' && activeKey !== 'overview') return undefined;
    const intervalMs = activeKey === 'live' ? LIVE_POLL_MS : OVERVIEW_POLL_MS;
    const interval = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const today = todayInputWindow().startDate;
      if (activeKeyRef.current === 'overview' && !rangeIncludesDate(overviewFiltersRef.current, today)) return;
      refreshActiveDashboard();
    }, intervalMs);
    return () => clearInterval(interval);
  }, [activeKey, refreshActiveDashboard]);

  useEffect(() => {
    const interval = setInterval(() => {
      const previousToday = todayRef.current;
      const nextToday = todayInputWindow();
      if (previousToday.startDate === nextToday.startDate) return;
      todayRef.current = nextToday;

      const currentFilters = overviewFiltersRef.current;
      const followedPreviousDay = currentFilters.startDate === previousToday.startDate && currentFilters.stopDate === previousToday.stopDate;
      if (followedPreviousDay) {
        const nextFilters = { ...currentFilters, startDate: nextToday.startDate, stopDate: nextToday.stopDate };
        overviewFiltersRef.current = nextFilters;
        setOverviewFilters(nextFilters);
      }

      if (activeKeyRef.current === 'live' || activeKeyRef.current === 'devices') loadDashboard(nextToday);
      if (activeKeyRef.current === 'overview' && followedPreviousDay) loadDashboard({ ...currentFilters, startDate: nextToday.startDate, stopDate: nextToday.stopDate });
      if (activeKeyRef.current === 'transactions') setTransactionRevision((value) => value + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, [loadDashboard]);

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
    overviewFiltersRef.current = nextFilters;
    setOverviewFilters(nextFilters);
    writeStatisticsFilters(nextFilters, { view: 'overview' });
    loadDashboard(nextFilters);
  }

  function handleNavigate(nextKey, request) {
    selectKey(nextKey);
    if (nextKey === 'transactions' && request) setTransactionRequest({ ...request, requestId: Date.now() });
    if (nextKey === 'notifications' && request) setUtilityRequest({ ...request, requestId: Date.now() });
  }

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>{t('common.skipToContent')}</a>
      <aside id="primary-navigation" aria-label={t('common.openNavigation')} className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''} ${sidebarCollapsed ? styles.sidebarCollapsed : ''}`}>
        <div className={styles.sidebarBrand}>
          <div className={styles.brandMark}><img src="/favicon.png" alt="" aria-hidden="true" /></div>
          <div className={styles.sidebarBrandCopy}>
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
          <button type="button" className={styles.signOut} onClick={onSignOut}><AppIcon name="logout" size={15}/> <span className={styles.signOutLabel}>{t('common.signOut')}</span></button>
        </div>
      </aside>

      {sidebarOpen && <button type="button" aria-label={t('common.close')} className={styles.backdrop} onClick={() => setSidebarOpen(false)} />}

      <main id="main-content" tabIndex="-1" className={`${styles.main} ${activeKey === 'live' ? styles.liveMain : ''} ${sidebarCollapsed ? styles.mainSidebarCollapsed : ''}`}>
        <div className={styles.systemBar}><span>DOH · 3D VEHICLE INTELLIGENCE</span><div><b>{t('common.station')} {String(stationConfig?.code || dashboard.stations[0] || '').trim() || '—'}</b></div></div>
        <header className={styles.header}>
          <div className={styles.headerLeading}>
            <button type="button" className={styles.menuButton} onClick={() => setSidebarOpen(true)} aria-label={t('common.openNavigation')} aria-controls="primary-navigation" aria-expanded={sidebarOpen}><AppIcon name="menu" size={20}/></button>
            <button
              type="button"
              className={styles.headerSidebarToggle}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!sidebarCollapsed}
              aria-controls="primary-navigation"
            >
              <AppIcon name={sidebarCollapsed ? 'chevronRight' : 'chevronLeft'} size={17}/>
            </button>
            <div className={styles.breadcrumb}><span>{t('brand.system')}</span><b>/</b><strong>{t(`nav.${activeKey}`)}</strong></div>
          </div>
          <div className={styles.headerActions}>
            <ThemeControl />
            <LanguageSwitch />
            <div className={styles.profileMenu}><button type="button" className={styles.userButton} aria-label={t('common.userMenu')} aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}><span className={styles.userAvatar}><AppIcon name="user" size={16}/></span><span className={styles.userName}>{t('profile.operator')}</span></button>{profileOpen && <div className={styles.profileDropdown}><strong>{t('profile.operator')}</strong><span>{t('profile.operator')}</span><button type="button" onClick={() => { selectKey('settings'); setProfileOpen(false); }}><AppIcon name="settings" size={15}/> {t('profile.accountSettings')}</button><button type="button" onClick={onSignOut}><AppIcon name="logout" size={15}/> {t('common.signOut')}</button></div>}</div>
          </div>
        </header>

        <section className={styles.content}>
          {activeKey === 'overview' && <OverviewDashboard dashboard={dashboard} filters={overviewFilters} onRefresh={handleOverviewRefresh} onNavigate={handleNavigate} token={token}/>}
          {activeKey === 'live' && <OperationsDashboard dashboard={dashboard} onRefresh={() => loadDashboard(todayInputWindow())} onNavigate={handleNavigate} token={token}/>}
          {activeKey === 'transactions' && <TransactionsView token={token} transactionRevision={transactionRevision} request={transactionRequest}/>}
          {activeKey === 'reports' && <ReportsHub token={token}/>}
          {activeKey === 'printReports' && <ReportPrintView token={token} onBack={() => selectKey('reports')}/>}
          {(activeKey === 'devices' || activeKey === 'notifications') && <OperationsUtilityView activeKey={activeKey} dashboard={dashboard} socketConnected={socketConnected} onRefresh={() => loadDashboard(todayInputWindow())} onNavigate={handleNavigate} request={utilityRequest} token={token}/>}
          {activeKey === 'settings' && <SystemSettingsView token={token}/>}
        </section>
      </main>
    </div>
  );
}
