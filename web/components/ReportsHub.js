import { useEffect, useState } from 'react';
import ReportsView from './ReportsView';
import TransactionReportView from './TransactionReportView';
import MeasurementReportView from './MeasurementReportView';
import VehicleClassReportView from './VehicleClassReportView';
import AppIcon from './AppIcon';
import styles from '../styles/WorkspaceViews.module.css';
import { useLanguage } from '../lib/i18n';

function initialView() {
  if (typeof window === 'undefined') return 'traffic';
  const requested = new URLSearchParams(window.location.search).get('report');
  if (requested === 'transactions') return 'traffic';
  return ['traffic', 'lpr', 'classes', 'measurements'].includes(requested) ? requested : 'traffic';
}

const TAB_VIEWS = ['traffic', 'lpr', 'classes', 'measurements'];

export default function ReportsHub({ token, transactionRevision = 0 }) {
  const { t } = useLanguage();
  const [view, setView] = useState(initialView);

  useEffect(() => {
    const onPopState = () => setView(initialView());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function selectView(nextView) {
    setView(nextView);
    const url = new URL(window.location.href);
    url.searchParams.set('report', nextView);
    url.searchParams.delete('print');
    window.history.pushState({}, '', url);
  }

  function handleTabKey(event, currentView) {
    const currentIndex = TAB_VIEWS.indexOf(currentView);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % TAB_VIEWS.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + TAB_VIEWS.length) % TAB_VIEWS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_VIEWS.length - 1;
    if (nextIndex === currentIndex) return;
    event.preventDefault();
    const nextView = TAB_VIEWS[nextIndex];
    selectView(nextView);
    window.requestAnimationFrame(() => document.getElementById(`report-tab-${nextView}`)?.focus());
  }

  return <div className={styles.reportHub}>
    <div className={styles.reportTabs} role="tablist" aria-label={t('nav.reports')}>
      <button id="report-tab-traffic" type="button" role="tab" tabIndex={view === 'traffic' ? 0 : -1} aria-selected={view === 'traffic'} aria-controls="report-panel-traffic" className={view === 'traffic' ? styles.reportTabActive : styles.reportTab} onClick={() => selectView('traffic')} onKeyDown={(event) => handleTabKey(event, 'traffic')}><AppIcon name="chart" size={16}/>{t('statistics.trafficTab')}</button>
      <button id="report-tab-lpr" type="button" role="tab" tabIndex={view === 'lpr' ? 0 : -1} aria-selected={view === 'lpr'} aria-controls="report-panel-lpr" className={view === 'lpr' ? styles.reportTabActive : styles.reportTab} onClick={() => selectView('lpr')} onKeyDown={(event) => handleTabKey(event, 'lpr')}><AppIcon name="chart" size={16}/>{t('reports.title')}</button>
      <button id="report-tab-classes" type="button" role="tab" tabIndex={view === 'classes' ? 0 : -1} aria-selected={view === 'classes'} aria-controls="report-panel-classes" className={view === 'classes' ? styles.reportTabActive : styles.reportTab} onClick={() => selectView('classes')} onKeyDown={(event) => handleTabKey(event, 'classes')}><AppIcon name="vehicle" size={16}/>{t('statistics.classTab')}</button>
      <button id="report-tab-measurements" type="button" role="tab" tabIndex={view === 'measurements' ? 0 : -1} aria-selected={view === 'measurements'} aria-controls="report-panel-measurements" className={view === 'measurements' ? styles.reportTabActive : styles.reportTab} onClick={() => selectView('measurements')} onKeyDown={(event) => handleTabKey(event, 'measurements')}><AppIcon name="ruler" size={16}/>{t('measurements.tab')}</button>
    </div>
    <div id={`report-panel-${view}`} role="tabpanel" aria-labelledby={`report-tab-${view}`} tabIndex="0">
      {view === 'traffic' ? <TransactionReportView token={token} transactionRevision={transactionRevision}/> : view === 'classes' ? <VehicleClassReportView token={token} transactionRevision={transactionRevision}/> : view === 'measurements' ? <MeasurementReportView token={token} transactionRevision={transactionRevision}/> : <ReportsView token={token} transactionRevision={transactionRevision} mode="lpr"/>}
    </div>
  </div>;
}
