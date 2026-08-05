import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateFitTransform,
  getBounds2D,
  getCanvasProjection,
  getHeightColor,
  getHeightRange,
  getRenderablePoints,
} from '../lib/pointCloudGeometry';
import {
  getPointCloudHeightColor,
  POINT_CLOUD_BACKGROUND_BOTTOM,
  POINT_CLOUD_BACKGROUND_TOP,
} from '../lib/pointCloudTheme';
import styles from '../styles/PointCloudViewer.module.css';

const HEIGHT_COLOR_STEPS = 32;

export default function PointCloudCanvasRenderer({ points, hostRef, zoom = 1, preset = 'iso', label = '', theme = 'light' }) {
  const canvasRef = useRef(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const renderPoints = useMemo(() => getRenderablePoints(points), [points]);
  const projectedPoints = useMemo(() => renderPoints
    .map((point) => {
      const projected = getCanvasProjection(point, preset);
      return projected ? [projected[0], projected[1], point[2]] : null;
    })
    .filter(Boolean), [renderPoints, preset]);
  const bounds = useMemo(() => getBounds2D(projectedPoints), [projectedPoints]);
  const heightRange = useMemo(() => getHeightRange(renderPoints), [renderPoints]);

  useEffect(() => {
    const element = hostRef.current;
    if (!element) return undefined;
    const update = () => setViewport({ width: element.clientWidth, height: element.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hostRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const frame = hostRef.current;
    const width = frame?.clientWidth || viewport.width;
    const height = frame?.clientHeight || viewport.height;
    const transform = calculateFitTransform(bounds, width, height);
    if (!canvas || !context || !transform) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    const darkTheme = theme === 'dark';
    if (darkTheme) {
      const background = context.createLinearGradient(0, 0, 0, height);
      background.addColorStop(0, POINT_CLOUD_BACKGROUND_TOP);
      background.addColorStop(1, POINT_CLOUD_BACKGROUND_BOTTOM);
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }

    context.save();
    context.strokeStyle = darkTheme ? 'rgba(85, 135, 157, 0.14)' : 'rgba(83, 116, 133, 0.18)';
    context.lineWidth = 1;
    const gridStep = 48;
    for (let x = gridStep / 2; x < width; x += gridStep) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = gridStep / 2; y < height; y += gridStep) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }
    context.strokeStyle = darkTheme ? 'rgba(91, 158, 180, 0.24)' : 'rgba(76, 121, 143, 0.34)';
    context.beginPath();
    context.moveTo(width / 2, 0);
    context.lineTo(width / 2, height);
    context.moveTo(0, height / 2);
    context.lineTo(width, height / 2);
    context.stroke();
    context.restore();

    const scale = transform.scale * zoom;
    const pointSize = darkTheme
      ? Math.max(2, Math.min(4.6, scale * 0.025))
      : Math.max(1.6, Math.min(3.6, scale * 0.02));
    const colorBuckets = Array.from({ length: HEIGHT_COLOR_STEPS }, () => []);
    projectedPoints.forEach(([x, y, z]) => {
      const screenX = width / 2 + (x - transform.centerX) * scale;
      const screenY = height / 2 - (y - transform.centerY) * scale;
      const heightRatio = Number.isFinite(z) ? Math.min(1, Math.max(0, (z - heightRange.min) / heightRange.range)) : 0.5;
      const bucketIndex = Math.round(heightRatio * (HEIGHT_COLOR_STEPS - 1));
      colorBuckets[bucketIndex].push([screenX, screenY]);
    });

    context.globalAlpha = 0.94;
    colorBuckets.forEach((bucket, index) => {
      if (!bucket.length) return;
      context.fillStyle = darkTheme ? 'rgba(2, 11, 20, 0.82)' : 'rgba(13, 35, 46, 0.56)';
      context.beginPath();
      bucket.forEach(([screenX, screenY]) => {
        context.moveTo(screenX + pointSize * 0.72, screenY);
        context.arc(screenX, screenY, pointSize * 0.72, 0, Math.PI * 2);
      });
      context.fill();
      context.fillStyle = darkTheme
        ? getPointCloudHeightColor(index / (HEIGHT_COLOR_STEPS - 1))
        : getHeightColor(index / (HEIGHT_COLOR_STEPS - 1));
      context.beginPath();
      bucket.forEach(([screenX, screenY]) => {
        context.moveTo(screenX + pointSize * 0.48, screenY);
        context.arc(screenX, screenY, pointSize * 0.48, 0, Math.PI * 2);
      });
      context.fill();
    });
    context.globalAlpha = 1;
  }, [bounds, heightRange, hostRef, projectedPoints, theme, viewport, zoom]);

  return <canvas ref={canvasRef} className={styles.canvasLayer} role="img" aria-label={label}/>;
}
