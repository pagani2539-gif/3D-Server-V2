import { useEffect, useRef } from 'react';
import { formatDateTime, formatTime, useLanguage } from '../lib/i18n';
import { useBodyScrollLock } from '../lib/bodyScrollLock';
import PointCloudViewer from './PointCloudViewer';
import { getTransactionStatus } from './VehicleTransactionTable';
import AppIcon from './AppIcon';
import { DesignButton, DesignIconButton, StatusBadge } from './DesignSystemPrimitives';
import styles from '../styles/OperationsDashboard.module.css';
import detailStyles from '../styles/RealtimeDetail.module.css';

const EMPTY_VALUE = '\u2014';

function Icon({ name, className = '' }) {
  return <AppIcon name={name} className={className || detailStyles.inlineIcon} size={18}/>;
}

function stageState(ready, current) { return ready ? 'success' : current ? 'processing' : 'waiting'; }
function stageStatusLabel(state, t) { return state === 'success' ? t('live.stageSuccess') : state === 'processing' ? t('live.stageProcessing') : state === 'disabled' ? t('live.stageDisabled') : t('live.stageWaiting'); }
export function pipelineSummaryState(stages) { return stages.some(([, , state]) => state === 'processing') ? 'processing' : stages.some(([, , state]) => state === 'waiting') ? 'waiting' : 'success'; }
export function pipelineSummary(stages, t) {
  const current = stages.find(([, , state]) => state === 'processing') || stages.find(([, , state]) => state === 'waiting');
  const activeStages = stages.filter(([, , state]) => state !== 'disabled');
  return current ? `${t('live.pipelineWorking')}: ${current[0]}` : `${activeStages.filter(([, , state]) => state === 'success').length}/${activeStages.length} ${t('live.pipelineSuccess')}`;
}

export function splitDimensions(value) {
  const parts = String(value || EMPTY_VALUE).split(/\s*[\u00D7x]\s*/);
  return parts.length === 3 ? parts : [EMPTY_VALUE, EMPTY_VALUE, EMPTY_VALUE];
}

function formatVehicleClass(value, lang) {
  const text = String(value || '').trim();
  if (!text || text === EMPTY_VALUE) return EMPTY_VALUE;
  return text;
}

export function buildTransactionStages(vehicle, t) {
  const hasClass = Boolean(vehicle?.type && vehicle.type !== EMPTY_VALUE);
  const complete = Boolean(vehicle?.hasPcd && vehicle?.hasLpr && vehicle?.hasOcr);
  const overviewState = vehicle?.hasOverview
    ? 'success'
    : vehicle && vehicle.overviewExpected === false
      ? 'disabled'
      : stageState(false, vehicle);
  return [
    [t('live.stageSensor'), 'lidar', vehicle ? 'success' : 'waiting'],
    [t('live.stagePointCloud'), 'pointCloud', stageState(vehicle?.hasPcd, vehicle)],
    [t('live.stageOverview'), overviewState === 'disabled' ? 'cameraOff' : 'camera', overviewState],
    [t('live.stageLpr'), 'lpr', stageState(vehicle?.hasLpr, vehicle)],
    [t('live.stageOcr'), 'ocr', stageState(vehicle?.hasOcr, vehicle?.hasLpr)],
    [t('live.stageAi'), 'ai', stageState(hasClass, vehicle?.hasPcd)],
    [t('live.stageDatabase'), 'database', vehicle?.id ? 'success' : 'waiting'],
    [t('live.stageCompleted'), 'check', complete ? 'success' : vehicle ? 'processing' : 'waiting'],
  ];
}

function waitForPrintImage(image) {
  if (image.complete) return Promise.resolve();
  return new Promise((resolve) => {
    let timer;
    const finish = () => {
      window.clearTimeout(timer);
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      resolve();
    };
    image.addEventListener('load', finish, { once: true });
    image.addEventListener('error', finish, { once: true });
    timer = window.setTimeout(finish, 2500);
  });
}

function printVehicleReport() {
  const images = [...document.querySelectorAll('[data-pdf-image]')];
  Promise.all(images.map(waitForPrintImage)).then(() => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
  });
}

export default function TransactionDetailDialog({ vehicle, stages = [], token, isLive = false, onClose, onPrevious, onNext, hasPrevious = false, hasNext = false }) {
  const { t, lang } = useLanguage();
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  const dialogDimensions = splitDimensions(vehicle?.dimensions);
  const status = vehicle ? getTransactionStatus(vehicle, lang).key : 'waiting';
  const pipelineStatus = pipelineSummary(stages, t);

  useBodyScrollLock(Boolean(vehicle));

  useEffect(() => {
    if (!vehicle) return undefined;
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const focusableSelector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const keepFocusInside = (event) => {
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll(focusableSelector)];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog?.addEventListener('keydown', keepFocusInside);
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', closeOnEscape);
    closeRef.current?.focus();
    return () => {
      dialog?.removeEventListener('keydown', keepFocusInside);
      document.removeEventListener('keydown', closeOnEscape);
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, [vehicle]);

  if (!vehicle) return null;
  const plate = vehicle.plate || EMPTY_VALUE;
  const province = vehicle.province || EMPTY_VALUE;
  const station = vehicle.station || EMPTY_VALUE;
  const statusLabel = status === 'complete' ? t('common.complete') : t('common.processing');
  const measurementItems = [
    [t('table.length'), 'length', dialogDimensions[0]],
    [t('table.width'), 'width', dialogDimensions[1]],
    [t('table.height'), 'height', dialogDimensions[2]],
  ];

  return <div className={detailStyles.dialogBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className={detailStyles.detailDialog} role="dialog" aria-modal="true" aria-labelledby="vehicle-detail-title" aria-describedby="vehicle-detail-meta" onMouseDown={(event) => event.stopPropagation()}>
      <header className={detailStyles.dialogHeader}>
        <div className={detailStyles.dialogIdentity}>
          {!isLive && <span className={`${detailStyles.dialogTag} ${detailStyles.dialogTagHistory}`}>
            <Icon name="clock"/>
            {t('live.history')}
          </span>}
          <div className={detailStyles.dialogHeaderCopy}>
            <h2 id="vehicle-detail-title">{plate}</h2>
            <p id="vehicle-detail-meta">
              <span>{province}</span>
              <span>{t('common.lane')} {vehicle.lane || EMPTY_VALUE}</span>
              <span>{vehicle.timestamp ? formatDateTime(vehicle.timestamp, lang) : EMPTY_VALUE}</span>
            </p>
          </div>
        </div>
        <div className={detailStyles.dialogActions}>
          <div className={detailStyles.dialogNavGroup}>
            <DesignButton icon="chevronLeft" onClick={onPrevious} disabled={!hasPrevious} aria-label={t('live.previousVehicle')}>{t('common.previous')}</DesignButton>
            <DesignButton icon="chevronRight" onClick={onNext} disabled={!hasNext} aria-label={t('live.nextVehicle')}>{t('common.next')}</DesignButton>
          </div>
          <DesignButton variant="primary" className={detailStyles.dialogPrint} icon="print" onClick={printVehicleReport}>{t('live.print')}</DesignButton>
          <DesignIconButton label={t('live.closeDetail')} icon="close" className={detailStyles.dialogClose} onClick={onClose} ref={closeRef} />
        </div>
      </header>

      <div className={detailStyles.dialogBody}>
        <aside className={detailStyles.dialogSummaryPanel} aria-label={t('live.vehicleDetails')}>
          <div className={detailStyles.dialogSummaryHeader}>
            <span><Icon name="vehicle"/>{t('live.vehicleDetails')}</span>
            <StatusBadge className={status === 'complete' ? detailStyles.dialogSuccess : detailStyles.dialogProcessing} status={status === 'complete' ? 'success' : 'processing'} icon={status === 'complete' ? 'check' : 'activity'}>{statusLabel}</StatusBadge>
          </div>
          <div className={detailStyles.dialogPlate}>
            <span>{t('transactions.plate')}</span>
            <strong>{plate}</strong>
            <small className={detailStyles.provinceText}>{province}</small>
          </div>
          <div className={detailStyles.dialogFacts}>
            <div className={detailStyles.dialogFactPrimary}><span><Icon name="database"/>{t('common.station')}</span><strong>{station}</strong></div>
            <div><span><Icon name="lane"/>{t('common.lane')}</span><strong>{vehicle.lane || EMPTY_VALUE}</strong></div>
            <div><span><Icon name="speed"/>{t('common.speed')}</span><strong>{vehicle.speed || EMPTY_VALUE}</strong></div>
            <div className={detailStyles.dialogFactWide}><span><Icon name="vehicle"/>{t('common.vehicleClass')}</span><strong>{formatVehicleClass(vehicle.type, lang)}</strong></div>
            <div className={detailStyles.dialogFactWide}><span><Icon name="clock"/>{t('common.timestamp')}</span><strong>{vehicle.timestamp ? formatTime(vehicle.timestamp, lang) : EMPTY_VALUE}</strong></div>
          </div>
          <div className={detailStyles.dialogMeasurements}>
            <span><Icon name="ruler"/>{t('live.measurements')}</span>
            <div>{measurementItems.map(([label, icon, value]) => <div key={label}><small><Icon name={icon}/>{label}</small><strong>{value} <em>m</em></strong></div>)}</div>
          </div>
          <div className={detailStyles.dialogIdentityLine}><span><Icon name="database"/>{t('live.transactionId')}</span><strong title={vehicle.id || ''}>{vehicle.id || EMPTY_VALUE}</strong></div>
        </aside>

        <section className={detailStyles.dialogViewerPanel} aria-label={t('live.pointCloud')}>
          <div className={detailStyles.dialogSectionHead}>
            <span><Icon name="pointCloud"/>{t('live.pointCloud')}</span>
            <StatusBadge className={vehicle.hasPcd ? detailStyles.dialogSuccess : detailStyles.dialogProcessing} status={vehicle.hasPcd ? 'success' : 'processing'} icon={vehicle.hasPcd ? 'check' : 'activity'}>{vehicle.hasPcd ? t('common.renderReady') : t('common.waitingPcd')}</StatusBadge>
          </div>
          <PointCloudViewer transactionId={vehicle.id} fallbackImage={vehicle.pcdImage} token={token} label={plate}/>
        </section>

        <section className={detailStyles.dialogEvidence} aria-label={t('live.printEvidence')}>
          <figure className={detailStyles.dialogEvidenceCard}>
            <figcaption className={detailStyles.dialogSectionHead}><span><Icon name="camera"/>{t('live.overviewSnapshot')}</span></figcaption>
            <div className={detailStyles.dialogEvidenceMedia}>{vehicle.overviewImage ? <img data-pdf-image="overview" src={vehicle.overviewImage} alt={`${t('live.overviewSnapshot')} ${plate}`} /> : <div className={detailStyles.dialogEmpty}><Icon name={vehicle.overviewExpected === false ? 'cameraOff' : 'camera'}/>{vehicle.overviewExpected === false ? t('live.overviewDisabled') : t('live.noImageOverview')}</div>}</div>
          </figure>
          <figure className={detailStyles.dialogEvidenceCard}>
            <figcaption className={detailStyles.dialogSectionHead}><span><Icon name="lpr"/>{t('live.lprSource')}</span></figcaption>
            <div className={detailStyles.dialogEvidenceMedia}>{vehicle.lprImage ? <img data-pdf-image="lpr" src={vehicle.lprImage} alt={`${t('live.lprSource')} ${plate}`} /> : <div className={detailStyles.dialogEmpty}><Icon name="lpr"/>{t('live.noImageLpr')}</div>}</div>
          </figure>
          <figure className={detailStyles.dialogEvidenceCard}>
            <figcaption className={detailStyles.dialogSectionHead}><span><Icon name="ocr"/>{t('live.ocrEvidence')}</span></figcaption>
            <div className={detailStyles.dialogOcrImage}>{vehicle.lprCropImage ? <img data-pdf-image="ocr" src={vehicle.lprCropImage} alt={`OCR ${plate}`} /> : <div className={detailStyles.dialogEmpty}><Icon name="ocr"/>{t('live.noImageCrop')}</div>}</div>
            <div className={detailStyles.dialogOcrResult}><span>{t('transactions.plate')}</span><strong>{plate}</strong><small className={detailStyles.provinceText}>{province}</small></div>
          </figure>
        </section>

        <section className={detailStyles.dialogPipeline} aria-label={t('live.pipeline')} aria-live="polite">
          <div className={detailStyles.dialogSectionHead}>
            <span><Icon name="lidar"/>{t('live.pipeline')}</span>
            <b className={detailStyles.pipelineSummary} data-state={pipelineSummaryState(stages)}>{pipelineStatus}</b>
          </div>
          <ol>{stages.map(([label, icon, state], index) => <li key={label} className={styles[state]} data-state={state} aria-current={state === 'processing' ? 'step' : undefined}>
            <span className={detailStyles.dialogStageIndex}>{index + 1}</span>
            <span className={detailStyles.dialogStageIcon}><Icon name={icon}/></span>
            <span className={detailStyles.dialogStageCopy}><strong>{label}</strong><small>{stageStatusLabel(state, t)}</small></span>
          </li>)}</ol>
        </section>
        <section className={detailStyles.dialogPrintEvidence} aria-label={t('live.printEvidence')}>
          <div className={detailStyles.dialogPrintEvidenceCard}><strong>{t('live.overviewSnapshot')}</strong>{vehicle.overviewImage ? <img data-pdf-image="overview-print" src={vehicle.overviewImage} alt={`${t('live.overviewSnapshot')} ${plate}`} /> : <div className={detailStyles.dialogEmpty}>{vehicle.overviewExpected === false ? t('live.overviewDisabled') : t('live.noImageOverview')}</div>}</div>
          <div className={detailStyles.dialogPrintEvidenceCard}><strong>{t('live.lprSource')}</strong>{vehicle.lprImage ? <img data-pdf-image="lpr-print" src={vehicle.lprImage} alt={`${t('live.lprSource')} ${plate}`} /> : <div className={detailStyles.dialogEmpty}>{t('live.noImageLpr')}</div>}</div>
          <div className={detailStyles.dialogPrintEvidenceCard}><strong>{t('live.ocrEvidence')}</strong>{vehicle.lprCropImage ? <img data-pdf-image="ocr-print" src={vehicle.lprCropImage} alt={`OCR ${plate}`} /> : <div className={detailStyles.dialogEmpty}>{t('live.noImageCrop')}</div>}<span>{plate} · {province}</span></div>
        </section>
      </div>
    </section>
  </div>;
}
