import { formatTime, useLanguage } from '../lib/i18n';
import AppIcon from './AppIcon';
import styles from '../styles/VehicleTransactionTable.module.css';

const EMPTY_VALUE = '—';

function isMissing(value) {
  const text = String(value ?? '').trim();
  return !text || text === EMPTY_VALUE || text === '—';
}

function displayValue(value) {
  return isMissing(value) ? EMPTY_VALUE : value;
}

function dimensionParts(value) {
  const parts = String(value || EMPTY_VALUE).split(/\s*[×x]\s*/i);
  return [parts[0] || EMPTY_VALUE, parts[1] || EMPTY_VALUE, parts[2] || EMPTY_VALUE];
}

function formatRowTime(value, lang) {
  if (!value) return EMPTY_VALUE;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : formatTime(date, lang);
}

function vehicleClassLabel(value, lang, thaiValue) {
  const text = String(lang === 'th' && thaiValue ? thaiValue : value || '').trim();
  if (isMissing(text)) return EMPTY_VALUE;
  return text;
}

export function getTransactionStatus(row, lang) {
  const hasOcr = typeof row.hasOcr === 'boolean' ? row.hasOcr : !isMissing(row.plate);
  if (row.hasPcd && row.hasLpr && hasOcr) {
    return {
      key: 'complete',
      label: lang === 'th' ? 'หลักฐานครบ' : 'Evidence ready',
      detail: lang === 'th' ? 'PCD, LPR และ OCR พร้อม' : 'PCD, LPR and OCR ready',
    };
  }
  if (!row.hasPcd && !row.hasLpr && !hasOcr) {
    return {
      key: 'waiting',
      label: lang === 'th' ? 'รอข้อมูล' : 'Waiting',
      detail: lang === 'th' ? 'รอภาพ PCD และ LPR' : 'Waiting for PCD and LPR',
    };
  }
  return {
    key: 'processing',
    label: lang === 'th' ? 'กำลังตรวจสอบ' : 'Processing',
    detail: lang === 'th' ? 'ข้อมูลยังไม่ครบ' : 'Some data needs review',
  };
}

function MediaPreview({ src, label, alt, noImage, variant = '', eager = false }) {
  return (
    <figure className={`${styles.mediaFigure} ${variant ? styles[variant] : ''}`}>
      {src ? <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} /> : <span className={styles.mediaFallback} role="img" aria-label={`${noImage} ${label.toLowerCase()}`}><AppIcon name={label.toLowerCase().includes('lpr') ? 'lpr' : label.toLowerCase().includes('ocr') ? 'ocr' : 'cameraOff'} size={16}/>{noImage}</span>}
    </figure>
  );
}

export default function VehicleTransactionTable({ rows = [], loading = false, limit, activeRowId, highlightRowId, onRowClick, emptyMessage, loadingMessage, ariaLabel }) {
  const { lang, t } = useLanguage();
  const resolvedEmptyMessage = emptyMessage || t('common.noData');
  const resolvedLoadingMessage = loadingMessage || t('common.loading');
  const resolvedAriaLabel = ariaLabel || t('transactions.caption');
  const visibleRows = Number.isFinite(limit) ? rows.slice(0, limit) : rows;

  return (
    <div className={styles.tableCard}>
      <div className={styles.tableScroll}>
        <table className={styles.transactionTable} aria-busy={loading}>
          <caption className={styles.srOnly}>{resolvedAriaLabel}. {t('table.selectRow')}</caption>
          <thead>
            <tr>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="pointCloud" size={14}/>{t('table.pointCloud')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="camera" size={14}/>{t('table.roadCamera')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="lpr" size={14}/>{t('table.frontCamera')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="ocr" size={14}/>{t('table.ocrPlate')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="vehicle" size={14}/>{t('table.vehicleData')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="ruler" size={14}/>{t('table.dimensions')}</span></th>
              <th scope="col"><span className={styles.headerLabel}><AppIcon name="check" size={14}/>{t('table.status')}</span></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="7" className={styles.empty}><span className={styles.loadingDot} />{resolvedLoadingMessage}</td></tr>}
            {!loading && visibleRows.length === 0 && <tr><td colSpan="7" className={styles.empty}>{resolvedEmptyMessage}</td></tr>}
            {!loading && visibleRows.map((row) => {
              const dimensions = dimensionParts(row.dimensions);
              const status = getTransactionStatus(row, lang);
              const plate = displayValue(row.plate);
              const detailedClassName = vehicleClassLabel(row.detailedClassName, lang, row.detailedClassNameTh);
              const vehicleClassName = !isMissing(detailedClassName) ? detailedClassName : vehicleClassLabel(row.type, lang, row.typeTh);
              const provinceMissing = isMissing(row.province);
              const plateMissing = isMissing(row.plate);
              const statusIcon = status.key === 'complete' ? 'check' : status.key === 'waiting' ? 'clock' : 'activity';
              const openRow = () => onRowClick?.(row);
              return (
                <tr key={row.id} className={`${activeRowId === row.id ? styles.rowActive : ''} ${highlightRowId === row.id ? styles.rowNew : ''}`.trim()} tabIndex="0" aria-label={`${plate}, ${status.label}`} onClick={openRow} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openRow(); } }}>
                  <td className={styles.mediaCell}><MediaPreview src={row.pcdImage} label="3D" noImage={t('table.noImage')} alt={`${plate} 3D point cloud`} variant="pointCloud" eager={activeRowId === row.id} /></td>
                  <td className={styles.mediaCell}><MediaPreview src={row.overviewImage} label={t('table.roadCamera')} noImage={t('table.noImage')} alt={`${plate} ${t('table.roadCamera')}`} eager={activeRowId === row.id} /></td>
                  <td className={styles.mediaCell}><MediaPreview src={row.lprImage} label={t('table.frontCamera')} noImage={t('table.noImage')} alt={`${plate} ${t('table.frontCamera')}`} eager={activeRowId === row.id} /></td>
                  <td><div className={styles.ocrCell}><MediaPreview src={row.lprCropImage} label={t('transactions.plate')} noImage={t('table.noImage')} alt={`${plate} OCR crop`} variant="ocrPreview" eager={activeRowId === row.id} /><div className={styles.identityGroup}>
                    <div className={styles.identityRow}><span><AppIcon name="lpr" size={13}/>{t('transactions.plate')}</span><strong>{plate}</strong><i className={`${styles.identityQuality} ${plateMissing ? styles.qualityMissing : styles.qualityReady}`} title={plateMissing ? t('live.noCrop') : t('table.ocrAvailable')}><AppIcon name={plateMissing ? 'alertTriangle' : 'check'} size={12}/></i></div>
                    <div className={styles.identityRow}><span><AppIcon name="globe" size={13}/>{t('transactions.province')}</span><strong className={styles.identityValueProvince}>{displayValue(row.province)}</strong><i className={`${styles.identityQuality} ${provinceMissing ? styles.qualityMissing : styles.qualityReady}`} title={provinceMissing ? t('table.provinceMissing') : t('table.provinceAvailable')}><AppIcon name={provinceMissing ? 'alertTriangle' : 'check'} size={12}/></i></div>
                  </div></div></td>
                  <td><div className={styles.vehicleCell}><strong>{vehicleClassName}</strong>{row.wrongWayCandidate && <small>WRONG-WAY CANDIDATE ({row.sourceDirection})</small>}<span><AppIcon name="speed" size={13}/>{displayValue(row.speed)} <i>·</i> <AppIcon name="lane" size={13}/>{displayValue(row.lane)}</span><small><AppIcon name="clock" size={12}/>{formatRowTime(row.timestamp, lang)}</small></div></td>
                  <td><div className={styles.dimensionCell} aria-label={`${t('table.length')} ${dimensions[0]} m, ${t('table.width')} ${dimensions[1]} m, ${t('table.height')} ${dimensions[2]} m`}><strong>{dimensions.join(' × ')} <small>m</small></strong><span>{t('table.length')} × {t('table.width')} × {t('table.height')}</span></div></td>
                  <td className={styles.statusCell}><span className={`${styles.statusBadge} ${styles[`status-${status.key}`]}`} title={status.detail}><AppIcon name={statusIcon} size={15}/><strong>{status.label}</strong><span className={styles.srOnly}>{status.detail}</span></span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
