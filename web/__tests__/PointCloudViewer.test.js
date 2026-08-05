import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PointCloudViewer, { getHeightColor, getHeightRange } from '../components/PointCloudViewer';
import { LanguageProvider } from '../lib/i18n';
import {
  getCanvasProjection,
  getMetricBounds,
  getRenderablePoints,
  restoreMetricPoint,
  restoreMetricPoints,
} from '../lib/pointCloudGeometry';

function projectLegacyPoint(lateral, longitudinal, height) {
  const cos150 = Math.cos(150 * Math.PI / 180);
  const sin20 = Math.sin(20 * Math.PI / 180);
  return [
    -(cos150 * lateral * 15 - cos150 * longitudinal * 30),
    lateral * 15 + sin20 * longitudinal * 30 + height * 30,
    height,
  ];
}

describe('PointCloudViewer height colors', () => {
  it('maps low and high points to the Viridis endpoints', () => {
    expect(getHeightColor(0)).toBe('rgb(68, 1, 84)');
    expect(getHeightColor(1)).toBe('rgb(253, 231, 37)');
  });

  it('clamps color ratios outside the supported range', () => {
    expect(getHeightColor(-1)).toBe(getHeightColor(0));
    expect(getHeightColor(2)).toBe(getHeightColor(1));
  });

  it('uses percentile bounds so an isolated height outlier does not flatten the palette', () => {
    const points = Array.from({ length: 100 }, (_, index) => [index, index, index]);
    points.push([101, 101, 10000]);
    const result = getHeightRange(points);

    expect(result.min).toBe(1);
    expect(result.range).toBe(98);
  });
});

describe('PointCloudViewer metric geometry', () => {
  it('recovers the original metric vehicle axes from the unchanged legacy API points', () => {
    const restored = restoreMetricPoint(projectLegacyPoint(2.47, 12.4, 4.18));

    expect(restored[0]).toBeCloseTo(12.4, 8);
    expect(restored[1]).toBeCloseTo(4.18, 8);
    expect(restored[2]).toBeCloseTo(2.47, 8);
  });

  it('preserves physical length, height, and width in the 3D bounding box', () => {
    const projected = [
      projectLegacyPoint(0, 0, 0),
      projectLegacyPoint(2.47, 12.4, 4.18),
    ];
    const bounds = getMetricBounds(restoreMetricPoints(projected));

    expect(bounds.size[0]).toBeCloseTo(12.4, 8);
    expect(bounds.size[1]).toBeCloseTo(4.18, 8);
    expect(bounds.size[2]).toBeCloseTo(2.47, 8);
  });

  it('uses the metric axes for top, front, and side Canvas fallback views', () => {
    const projected = projectLegacyPoint(2.47, 12.4, 4.18);

    expect(getCanvasProjection(projected, 'top')).toEqual(expect.arrayContaining([
      expect.closeTo(12.4, 8),
      expect.closeTo(2.47, 8),
    ]));
    expect(getCanvasProjection(projected, 'front')).toEqual(expect.arrayContaining([
      expect.closeTo(2.47, 8),
      expect.closeTo(4.18, 8),
    ]));
    expect(getCanvasProjection(projected, 'side')).toEqual(expect.arrayContaining([
      expect.closeTo(12.4, 8),
      expect.closeTo(4.18, 8),
    ]));
  });

  it('removes sparse road returns while retaining the vehicle scan', () => {
    const road = Array.from({ length: 20 }, (_, index) => [index, index, 0]);
    const vehicle = Array.from({ length: 80 }, (_, index) => [index, index, 2 + (index % 3) * 0.1]);
    const result = getRenderablePoints([...road, ...vehicle]);

    expect(result).toHaveLength(80);
    expect(result.every((point) => point[2] > 0)).toBe(true);
  });
});

describe('PointCloudViewer renderer fallback', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem('3d-scanner-language', 'en');
    global.ResizeObserver = class ResizeObserver {
      observe() {}
      disconnect() {}
    };
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      setTransform: jest.fn(),
      clearRect: jest.fn(),
      save: jest.fn(),
      restore: jest.fn(),
      beginPath: jest.fn(),
      moveTo: jest.fn(),
      lineTo: jest.fn(),
      stroke: jest.fn(),
      rect: jest.fn(),
      fill: jest.fn(),
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ header: {}, data: [projectLegacyPoint(1, 2, 0.8)] }),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete global.ResizeObserver;
  });

  it('keeps the existing PCD request contract and falls back to Canvas without WebGL', async () => {
    render(<LanguageProvider>
      <PointCloudViewer transactionId="tx-1" token="test-token" label="70-3038"/>
    </LanguageProvider>);

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:3210/sensor-3d/pcd?id=tx-1',
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
        signal: expect.any(AbortSignal),
      }),
    ));
    expect(await screen.findByText('2D Canvas')).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Point Cloud tools' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Realistic' })).not.toBeInTheDocument();
  });

  it('upgrades a low-resolution snapshot to a sharp local canvas preview', async () => {
    render(<LanguageProvider>
      <PointCloudViewer transactionId="tx-2" fallbackImage="/pcd-preview.jpeg" token="test-token" label="70-3038"/>
    </LanguageProvider>);

    expect(screen.getByRole('button', { name: 'Open 3D view' })).toBeInTheDocument();
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:3210/sensor-3d/pcd?id=tx-2',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ));

    fireEvent.click(screen.getByRole('button', { name: 'Open 3D view' }));
  });
});
