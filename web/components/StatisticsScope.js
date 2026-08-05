import { formatDateTime, useLanguage } from '../lib/i18n';
import styles from '../styles/WorkspaceViews.module.css';

export default function StatisticsScope({ asOf, granularity = '', source = null }) {
  const { t, lang } = useLanguage();
  const sourceMode = typeof source === 'string' ? source : source?.mode;
  return <div className={styles.statisticsContext} role="status" aria-live="polite">
    <span><strong>{t('statistics.timezone')}:</strong> Asia/Bangkok</span>
    <span><strong>{t('statistics.snapshot')}:</strong> {asOf ? formatDateTime(new Date(asOf), lang) : t('common.loading')}</span>
    {granularity ? <span><strong>{t('statistics.granularity')}:</strong> {t(`statistics.${granularity}`)}</span> : null}
    {sourceMode ? <span><strong>{t('statistics.dataSource')}:</strong> {t(`statistics.source_${sourceMode.replace('-', '_')}`)}</span> : null}
  </div>;
}
