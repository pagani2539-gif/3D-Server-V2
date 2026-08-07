import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatNumber, useLanguage } from '../lib/i18n';
import {
  calculateFitTransform,
  getHeightColor,
  getHeightRange,
} from '../lib/pointCloudGeometry';
import AppIcon from './AppIcon';
import { DesignIconButton } from './DesignSystemPrimitives';
import PointCloudCanvasRenderer from './PointCloudCanvasRenderer';
import PointCloudThreeRenderer, { canUseWebGL } from './PointCloudThreeRenderer';
import styles from '../styles/PointCloudViewer.module.css';

export { calculateFitTransform, getHeightColor, getHeightRange } from '../lib/pointCloudGeometry';

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 8;
// Canvas is the stable default for the sparse transversal laser scans. Set
// NEXT_PUBLIC_POINT_CLOUD_RENDERER=three when an operator needs true orbitable
// WebGL inspection without changing the API response.
const DEFAULT_RENDERER = process.env.NEXT_PUBLIC_POINT_CLOUD_RENDERER === 'three' ? 'three' : 'canvas';
const VIEW_PRESETS = ['iso', 'top', 'front', 'side'];
const DEFAULT_VIEW_PRESET = 'iso';
const PCD_RETRY_INTERVAL_MS = 2000;
const PCD_RETRY_MAX_WAIT_MS = 180000;

function validPoint(point) {
  return Array.isArray(point)
    && point.length >= 3
    && Number.isFinite(point[0])
    && Number.isFinite(point[1])
    && Number.isFinite(point[2]);
}

export default function PointCloudViewer({ transactionId, fallbackImage, token, label }) {
  const { t, lang } = useLanguage();
  const frameRef = useRef(null);
  const commandIdRef = useRef(0);
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [staticImageError, setStaticImageError] = useState(false);
  const [interactiveRequested, setInteractiveRequested] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [snapshotOnlyRequested, setSnapshotOnlyRequested] = useState(false);
  const [controlMessage, setControlMessage] = useState('');
  const [renderer, setRenderer] = useState(DEFAULT_RENDERER);
  const [rendererReady, setRendererReady] = useState(DEFAULT_RENDERER === 'canvas');
  const [displayMode, setDisplayMode] = useState('measurement');
  const [viewPreset, setViewPreset] = useState(DEFAULT_VIEW_PRESET);
  const [cameraSide, setCameraSide] = useState('front');
  const [zoom, setZoom] = useState(1);
  const [command, setCommand] = useState({ id: 0, type: '' });
  const heightRange = useMemo(() => getHeightRange(points), [points]);
  const hasPoints = points.length > 0;
  // Keep the dashboard preview consistent with the compact image used in the
  // transaction table. The live PCD endpoint remains the fallback when the
  // stored image is missing or cannot be loaded.
  const autoPreviewMode = Boolean(fallbackImage) && previewReady && !interactiveRequested;
  const staticImageMode = Boolean(fallbackImage) && !staticImageError && !interactiveRequested && !previewReady;
  const compactPreviewMode = staticImageMode || autoPreviewMode;
  const canvasLabel = `${t('table.pointCloud')} ${label || ''}`.trim();

  const markRendererReady = useCallback(() => setRendererReady(true), []);
  const useCanvasFallback = useCallback(() => {
    setRenderer('canvas');
    setRendererReady(true);
    setControlMessage(t('pointCloud.webglFallback'));
  }, [t]);

  const openInteractive3D = useCallback(() => {
    setInteractiveRequested(true);
    setSnapshotOnlyRequested(false);
    setControlMessage('');
    const nextRenderer = canUseWebGL() ? 'three' : 'canvas';
    setRenderer(nextRenderer);
    setRendererReady(nextRenderer === 'canvas');
  }, []);

  const returnToSnapshot = useCallback(() => {
    setInteractiveRequested(false);
    setSnapshotOnlyRequested(true);
    setPreviewReady(false);
    setPoints([]);
    setError('');
    setControlMessage('');
  }, []);

  useEffect(() => {
    setInteractiveRequested(false);
    setStaticImageError(false);
    setPreviewReady(false);
    setSnapshotOnlyRequested(false);
    setPoints([]);
  }, [fallbackImage, transactionId]);

  useEffect(() => {
    if (DEFAULT_RENDERER === 'canvas') {
      setRenderer('canvas');
      setRendererReady(true);
      return;
    }
    const nextRenderer = canUseWebGL() ? 'three' : 'canvas';
    setRenderer(nextRenderer);
    setRendererReady(nextRenderer === 'canvas');
    if (nextRenderer === 'canvas') setControlMessage(t('pointCloud.webglFallback'));
  }, [t]);

  useEffect(() => {
    if (snapshotOnlyRequested) {
      setLoading(false);
      return undefined;
    }
    if (!transactionId) {
      setPoints([]);
      setError('');
      return undefined;
    }
    const controller = new AbortController();
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || '/backend';
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const startedAt = Date.now();
    let retryTimer;
    let disposed = false;
    setLoading(true);
    setError('');
    setControlMessage('');
    setRendererReady(false);
    const loadPoints = async () => {
      try {
        const response = await fetch(`${apiUrl}/sensor-3d/pcd?id=${encodeURIComponent(transactionId)}`, { headers, signal: controller.signal });
        if (!response.ok) throw new Error('Point Cloud request failed');
        const payload = await response.json();
        const nextPoints = Array.isArray(payload?.data) ? payload.data.filter(validPoint) : [];
        if (disposed) return;

        setPoints(nextPoints);
        if (fallbackImage && !interactiveRequested && nextPoints.length) setPreviewReady(true);
        setZoom(1);
        setError('');

        if (!nextPoints.length && Date.now() - startedAt < PCD_RETRY_MAX_WAIT_MS) {
          retryTimer = window.setTimeout(loadPoints, PCD_RETRY_INTERVAL_MS);
          return;
        }
        setLoading(false);
      } catch (requestError) {
        if (disposed || requestError.name === 'AbortError') return;
        if (Date.now() - startedAt < PCD_RETRY_MAX_WAIT_MS) {
          setError('');
          retryTimer = window.setTimeout(loadPoints, PCD_RETRY_INTERVAL_MS);
          return;
        }
        setError(t('pointCloud.loadError'));
        setLoading(false);
      }
    };

    loadPoints();
    return () => {
      disposed = true;
      controller.abort();
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [fallbackImage, interactiveRequested, snapshotOnlyRequested, t, token, transactionId]);

  function sendCommand(type) {
    commandIdRef.current += 1;
    setCommand({ id: commandIdRef.current, type });
  }

  function zoomBy(factor) {
    if (renderer === 'three') {
      sendCommand(factor > 1 ? 'zoomIn' : 'zoomOut');
      return;
    }
    setZoom((value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value * factor)));
  }

  function fit() {
    if (renderer === 'three') sendCommand('fit');
    else setZoom(1);
  }

  function home() {
    setViewPreset(DEFAULT_VIEW_PRESET);
    setZoom(1);
    sendCommand('home');
  }

  function openFullscreen() {
    frameRef.current?.requestFullscreen?.()
      .catch?.(() => setControlMessage(t('pointCloud.fullscreenUnavailable')));
  }

  function handleFrameKeyDown(event) {
    if (!hasPoints) return;
    const preset = { 1: 'iso', 2: 'top', 3: 'front', 4: 'side' }[event.key];
    if (preset) {
      event.preventDefault();
      setViewPreset(preset);
    }
    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      home();
    }
    if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomBy(1.2);
    }
    if (event.key === '-' || event.key === '_') {
      event.preventDefault();
      zoomBy(1 / 1.2);
    }
  }

  const heightMin = Number.isFinite(heightRange.min) ? heightRange.min.toFixed(1) : '0.0';
  const heightMax = Number.isFinite(heightRange.max) ? heightRange.max.toFixed(1) : '0.0';
  const getPresetShortLabel = (preset) => renderer === 'canvas' && preset === 'iso'
    ? t('pointCloud.obliqueShort')
    : preset.toUpperCase();
  const readySummary = hasPoints
    ? `${formatNumber(points.length, lang)} ${t('common.points')}, ${t(`pointCloud.${viewPreset}`)}, ${t(`pointCloud.${displayMode}`)}`
    : '';

  return <div className={`${styles.viewer} ${compactPreviewMode ? styles.staticViewer : ''}`}>
    {!compactPreviewMode && <div className={styles.viewerControls} role="toolbar" aria-label={t('pointCloud.tools')}>
      {interactiveRequested && <button
        type="button"
        className={styles.backControl}
        onClick={returnToSnapshot}
        aria-label={lang === 'th' ? 'ย้อนกลับไปภาพ 2D' : 'Back to 2D preview'}
        title={lang === 'th' ? 'ย้อนกลับไปภาพ 2D' : 'Back to 2D preview'}
      ><AppIcon name="chevronLeft" size={16}/><span>{lang === 'th' ? 'ย้อนกลับ' : 'Back'}</span></button>}
      {renderer === 'three' && <div className={styles.modeGroup} role="group" aria-label={t('pointCloud.displayMode')}>
        {['measurement', 'realistic'].map((mode) => <button
          key={mode}
          type="button"
          className={displayMode === mode ? styles.activeControl : ''}
          onClick={() => setDisplayMode(mode)}
          disabled={!hasPoints || renderer !== 'three'}
          aria-pressed={displayMode === mode}
        ><AppIcon name={mode === 'measurement' ? 'ruler' : 'eye'} size={15}/>{t(`pointCloud.${mode}`)}</button>)}
      </div>}

      <div className={styles.presetGroup} role="group" aria-label={t('pointCloud.views')}>
        {VIEW_PRESETS.map((preset) => <button
          key={preset}
          type="button"
          className={viewPreset === preset ? styles.activeControl : ''}
          onClick={() => setViewPreset(preset)}
          disabled={!hasPoints}
          aria-pressed={viewPreset === preset}
          title={t(`pointCloud.${preset}`)}
        ><AppIcon name="cube" size={15}/>{getPresetShortLabel(preset)}</button>)}
      </div>

      {renderer === 'three' && <div className={styles.sideGroup} role="group" aria-label={t('pointCloud.cameraSide')}>
        {['front', 'rear'].map((side) => <button
          key={side}
          type="button"
          className={cameraSide === side ? styles.activeControl : ''}
          onClick={() => setCameraSide(side)}
          disabled={!hasPoints || renderer !== 'three'}
          aria-pressed={cameraSide === side}
        ><AppIcon name={side === 'front' ? 'arrowUp' : 'arrowDown'} size={15}/>{t('pointCloud.' + side + 'Side')}</button>)}
      </div>}

      <div className={styles.actionGroup} role="group" aria-label={t('pointCloud.cameraTools')}>
        <DesignIconButton icon="fit" label={t('pointCloud.fit')} title={t('pointCloud.fit')} onClick={fit} disabled={!hasPoints} />
        <DesignIconButton icon="zoomIn" label={t('pointCloud.zoomIn')} title={t('pointCloud.zoomIn')} onClick={() => zoomBy(1.2)} disabled={!hasPoints} />
        <DesignIconButton icon="zoomOut" label={t('pointCloud.zoomOut')} title={t('pointCloud.zoomOut')} onClick={() => zoomBy(1 / 1.2)} disabled={!hasPoints} />
        <DesignIconButton icon="fullscreen" label={t('pointCloud.fullscreen')} title={t('pointCloud.fullscreen')} onClick={openFullscreen} disabled={!hasPoints} />
      </div>
    </div>}

    <div
      ref={frameRef}
      className={`${styles.frame} ${compactPreviewMode ? styles.staticFrame : ''}`}
      role="region"
      tabIndex={hasPoints ? 0 : undefined}
      onKeyDown={handleFrameKeyDown}
      aria-label={canvasLabel}
      aria-describedby="point-cloud-instructions point-cloud-status"
    >
      {hasPoints && renderer === 'three' && <PointCloudThreeRenderer
        points={points}
        hostRef={frameRef}
        mode={displayMode}
        preset={viewPreset}
        cameraSide={cameraSide}
        command={command}
        label={canvasLabel}
        onReady={markRendererReady}
        onUnavailable={useCanvasFallback}
      />}
      {hasPoints && renderer === 'canvas' && <PointCloudCanvasRenderer
        points={points}
        hostRef={frameRef}
        zoom={zoom}
        preset={viewPreset}
        label={canvasLabel}
        theme={autoPreviewMode ? 'dark' : 'light'}
      />}
      {staticImageMode && <img
        src={fallbackImage}
        alt={`${t('table.pointCloud')} ${label || ''}`}
        onError={() => setStaticImageError(true)}
      />}
      {compactPreviewMode && <div className={styles.staticLegend} aria-label={t('pointCloud.heightLegend')}>
        <strong>{t('pointCloud.height')}</strong>
        <div className={styles.staticLegendScale}>
          <div className={styles.staticLegendGradient}/>
          <span>{t('pointCloud.lowHigh')}</span>
        </div>
      </div>}
      {compactPreviewMode && transactionId && <button
        type="button"
        className={styles.open3dButton}
        onClick={openInteractive3D}
      ><AppIcon name="pointCloud" size={16}/>{lang === 'th' ? 'เปิดมุมมอง 3D' : 'Open 3D view'}</button>}
      {!staticImageMode && !hasPoints && fallbackImage && !loading && <img src={fallbackImage} alt={`${t('table.pointCloud')} ${label || ''}`}/>}
      {((loading && !staticImageMode) || (hasPoints && renderer === 'three' && !rendererReady)) && <div className={styles.message}>{loading ? t('pointCloud.calculating') : t('pointCloud.building3d')}</div>}
      {!loading && !hasPoints && !fallbackImage && <div className={styles.message}>{error || t('pointCloud.noData')}</div>}
      {error && fallbackImage && <div className={styles.fallback}>{t('pointCloud.fallback')}</div>}

      {hasPoints && !compactPreviewMode && <div className={styles.viewportHud}>
        <span className={styles.rendererBadge}>{renderer === 'three' ? t('pointCloud.webgl3d') : t('pointCloud.canvasFallback')}</span>
        <span className={styles.heightLegend} aria-label={`${t('pointCloud.heightLegend')} ${heightMin}–${heightMax} m`}>
          <small>{t('pointCloud.height')}</small><i/><b>{heightMin}–{heightMax} m</b>
        </span>
        <span className={styles.pointCount}>{formatNumber(points.length, lang)} {t('common.points')}</span>
      </div>}

      {hasPoints && !compactPreviewMode && <div className={styles.directionHint} aria-hidden="true"><span>XYZ</span><b>{t('pointCloud.forward')} →</b></div>}
      {hasPoints && !compactPreviewMode && <div id="point-cloud-instructions" className={styles.interactionHint}>{renderer === 'three' ? t('pointCloud.interaction3d') : t('pointCloud.interaction2d')}</div>}
      <span id="point-cloud-status" className={styles.srOnly} aria-live="polite" aria-atomic="true">
        {loading ? t('pointCloud.calculating') : error || controlMessage || readySummary}
      </span>
      {controlMessage && <div className={styles.controlNotice}>{controlMessage}</div>}
    </div>
  </div>;
}
