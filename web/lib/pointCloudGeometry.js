import { getPointCloudHeightColorComponents } from './pointCloudTheme';

// The legacy API returns a reversible 2D presentation transform rather than
// the original metric sensor axes. Keep the endpoint contract unchanged and
// recover the metric axes in the browser for the WebGL inspection view.
const COS_150 = Math.cos(150 * Math.PI / 180);
const SIN_20 = Math.sin(20 * Math.PI / 180);
const MATRIX_A = -COS_150 * 15;
const MATRIX_B = COS_150 * 30;
const MATRIX_C = 15;
const MATRIX_D = SIN_20 * 30;
const MATRIX_DETERMINANT = MATRIX_A * MATRIX_D - MATRIX_B * MATRIX_C;

function percentile(sortedValues, ratio) {
  if (!sortedValues.length) return 0;
  const index = Math.min(sortedValues.length - 1, Math.max(0, Math.floor((sortedValues.length - 1) * ratio)));
  return sortedValues[index];
}

export function getHeightColorComponents(ratio) {
  return getPointCloudHeightColorComponents(ratio);
}

export function getHeightColor(ratio) {
  const color = getHeightColorComponents(ratio);
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

export function getHeightRange(points) {
  const heights = points.map((point) => point[2]).filter(Number.isFinite).sort((a, b) => a - b);
  if (!heights.length) return { min: 0, range: 1, max: 1 };
  const min = percentile(heights, 0.01);
  const max = percentile(heights, 0.99);
  return { min, max, range: Math.max(max - min, 0.01) };
}

export function restoreMetricPoint(point) {
  if (!Array.isArray(point) || point.length < 3) return null;
  const projectedX = Number(point[0]);
  const projectedY = Number(point[1]);
  const height = Number(point[2]);
  if (![projectedX, projectedY, height].every(Number.isFinite)) return null;

  const adjustedY = projectedY - 30 * height;
  const lateral = (projectedX * MATRIX_D - MATRIX_B * adjustedY) / MATRIX_DETERMINANT;
  const longitudinal = (MATRIX_A * adjustedY - MATRIX_C * projectedX) / MATRIX_DETERMINANT;
  const clean = (value) => Math.abs(value) < 1e-9 ? 0 : value;

  // Three.js uses Y as the vertical axis. X is vehicle travel/length and Z is
  // the lateral/width axis.
  return [clean(longitudinal), clean(height), clean(lateral)];
}

export function restoreMetricPoints(points) {
  return points.map(restoreMetricPoint).filter(Boolean);
}

// Basis vectors for the legacy oblique/ISO image. Using this basis in WebGL
// keeps the interactive camera aligned with the 2D preview instead of showing
// the same scan from a different diagonal.
export function getLegacyIsoBasis() {
  const normalize = (vector) => {
    const length = Math.hypot(...vector) || 1;
    return vector.map((value) => value / length);
  };
  const dot = (left, right) => left.reduce((sum, value, index) => sum + value * right[index], 0);
  const subtract = (left, right, scale) => left.map((value, index) => value - right[index] * scale);
  const cross = (left, right) => [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0],
  ];

  // Metric axes are [longitudinal, height, lateral].
  const right = normalize([MATRIX_B, 0, MATRIX_A]);
  const rawUp = normalize([SIN_20 * 30, 30, 15]);
  const up = normalize(subtract(rawUp, right, dot(rawUp, right)));
  const view = normalize(cross(right, up));
  return { right, up, view };
}

// Laser files contain a small set of road-return points at the lowest Z. Keep
// the source response unchanged, but omit that visual noise from the vehicle
// inspection layer so the vehicle envelope remains readable.
export function getRenderablePoints(points) {
  const finitePoints = points.filter((point) => Array.isArray(point) && Number.isFinite(point[2]));
  if (finitePoints.length < 40) return finitePoints;
  const heights = finitePoints.map((point) => point[2]);
  const min = Math.min(...heights);
  const max = Math.max(...heights);
  const threshold = Math.min(0.12, Math.max(0.03, (max - min) * 0.02));
  const filtered = finitePoints.filter((point) => point[2] > min + threshold);
  return filtered.length >= finitePoints.length * 0.65 ? filtered : finitePoints;
}

export function getMetricBounds(points) {
  if (!points.length) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  points.forEach((point) => {
    for (let index = 0; index < 3; index += 1) {
      if (point[index] < min[index]) min[index] = point[index];
      if (point[index] > max[index]) max[index] = point[index];
    }
  });
  const size = max.map((value, index) => Math.max(value - min[index], 0.01));
  const center = max.map((value, index) => (value + min[index]) / 2);
  return { min, max, size, center };
}

export function getCanvasProjection(point, preset = 'iso') {
  if (preset === 'iso') return [point[0], point[1]];
  const metric = restoreMetricPoint(point);
  if (!metric) return null;
  if (preset === 'top') return [metric[0], metric[2]];
  if (preset === 'front') return [metric[2], metric[1]];
  if (preset === 'side') return [metric[0], metric[1]];
  return [point[0], point[1]];
}

export function getBounds2D(points) {
  if (!points.length) return null;
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  points.forEach(([x, y]) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(maxX - minX, 1),
    height: Math.max(maxY - minY, 1),
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export function calculateFitTransform(bounds, viewportWidth, viewportHeight, margin = 0.14) {
  if (!bounds || !viewportWidth || !viewportHeight) return null;
  const usableWidth = viewportWidth * (1 - margin * 2);
  const usableHeight = viewportHeight * (1 - margin * 2);
  return {
    scale: Math.min(usableWidth / bounds.width, usableHeight / bounds.height),
    centerX: bounds.centerX,
    centerY: bounds.centerY,
  };
}
