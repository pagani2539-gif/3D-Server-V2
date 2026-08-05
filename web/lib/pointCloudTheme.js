// Shared visual language for both the 2D and WebGL point-cloud renderers.
// These values describe relative height only; they are not alert/status colors.
export const POINT_CLOUD_BACKGROUND_TOP = '#0B1728';
export const POINT_CLOUD_BACKGROUND_BOTTOM = '#030812';
export const POINT_CLOUD_GRID_MAJOR = '#27506B';
export const POINT_CLOUD_GRID_MINOR = '#0C2638';

export const POINT_CLOUD_HEIGHT_STOPS = [
  [68, 1, 84],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37],
];

export function getPointCloudHeightColorComponents(ratio) {
  const position = Math.min(1, Math.max(0, ratio)) * (POINT_CLOUD_HEIGHT_STOPS.length - 1);
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.min(POINT_CLOUD_HEIGHT_STOPS.length - 1, lowerIndex + 1);
  const amount = position - lowerIndex;
  const lower = POINT_CLOUD_HEIGHT_STOPS[lowerIndex];
  const upper = POINT_CLOUD_HEIGHT_STOPS[upperIndex];
  return lower.map((value, index) => Math.round(value + (upper[index] - value) * amount));
}

export function getPointCloudHeightColor(ratio) {
  const color = getPointCloudHeightColorComponents(ratio);
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}
