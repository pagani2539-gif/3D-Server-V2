import { useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import styles from '../styles/LoginPage.module.css';

const demo = {
  plate: '70 XXXX',
  province: 'กรุงเทพมหานคร',
  length: '12.45',
  width: '2.55',
  height: '4.10',
  speed: '72',
};

function CapabilityIcon({ type }) {
  const paths = {
    detection: <><rect x="3" y="6" width="18" height="13" rx="2"/><circle cx="12" cy="12.5" r="3"/><path d="M8 6l1.5-2h5L16 6M6 10h1"/></>,
    measurement: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/><path d="M2 3h6M2 3l2-2M2 3l2 2m18 16h-6m6 0-2-2m2 2-2 2"/></>,
    storage: <><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v9c0 1.7 3.1 3 7 3 1 0 2-.1 2.8-.3M5 10c0 1.7 3.1 3 7 3"/><path d="m17 14 2 1v3c0 1.5-1 2.5-2 3-1-.5-2-1.5-2-3v-3z"/></>,
    analytics: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/><circle cx="7" cy="15" r="1"/><circle cx="11" cy="11" r="1"/><circle cx="14" cy="13" r="1"/><circle cx="19" cy="7" r="1"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[type]}</svg>;
}

export default function LoginSystemPreview() {
  const { lang, t } = useLanguage();
  const metrics = [
    ['length', t('loginPreview.length'), demo.length, 'm'],
    ['width', t('loginPreview.width'), demo.width, 'm'],
    ['height', t('loginPreview.height'), demo.height, 'm'],
    ['speed', t('loginPreview.speed'), demo.speed, lang === 'th' ? 'กม./ชม.' : 'km/h'],
  ];

  return (
    <section className={styles.showcase} aria-label={t('loginPreview.metrics')}>
      <div className={styles.showcaseBackdrop} />
      <header className={styles.showcaseHeader}>
        <div className={styles.previewBadges}><span className={styles.consoleBadge}>▣ {t('loginPreview.console')}</span><span className={styles.demoBadge}>{t('loginPreview.demo')}</span></div>
        <h2>{t('brand.system')}</h2>
        <b />
        <h3>{t('loginPreview.dimensionTitle')}</h3>
        <p>{t('loginPreview.dimensionSubtitle')}</p>
      </header>

      <div className={styles.plateBlock}>
        <span>{t('loginPreview.detected')}</span>
        <strong>{demo.plate}</strong>
        <b>{t('loginPreview.province')}</b>
      </div>

      <section className={styles.metricsCard}>
          <header><div><span>{t('loginPreview.console')}</span><strong>{t('loginPreview.metrics')}</strong></div></header>
        <div className={styles.metricsBody}>
          <div className={styles.vehicleDiagram} aria-hidden="true">
            <span>{t('loginPreview.dimensionMap')}</span>
            <div className={styles.realisticTruck}>
              <div className={styles.scanSweep}/>
              <div className={styles.pointCloud}/>
              <div className={styles.lengthMeasure}><i/><i/></div>
              <div className={styles.heightMeasure}><i/><i/></div>
              <b className={styles.lengthTag}>L 12.45 m</b>
              <b className={styles.heightTag}>H 4.10 m</b>
            </div>
            <small>{t('loginPreview.demoVehicle')}</small>
          </div>
          <div className={styles.metricList}>
            {metrics.map(([type, label, value, unit]) => (
              <article key={type}><i aria-hidden="true"><AppIcon name={type} size={20}/></i><div><span>{label}</span><strong>{value}<small>{unit}</small></strong></div></article>
            ))}
          </div>
        </div>
      </section>

      <footer className={styles.capabilities}>
        <span><CapabilityIcon type="detection"/><small>{t('loginPreview.detection')}</small></span>
        <span><CapabilityIcon type="measurement"/><small>{t('loginPreview.measurement')}</small></span>
        <span><CapabilityIcon type="storage"/><small>{t('loginPreview.storage')}</small></span>
        <span><CapabilityIcon type="analytics"/><small>{t('loginPreview.analytics')}</small></span>
      </footer>
    </section>
  );
}
