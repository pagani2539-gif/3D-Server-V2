import { dateInputWindow, normalizeTransaction } from '../lib/dashboardApi';

describe('dashboard and transaction data mapping', () => {
  it('builds the backend date format and normalizes transaction dimensions', () => {
    expect(dateInputWindow('2026-07-16', '2026-07-16')).toEqual({ startDate: '16-07-2026 00:00', stopDate: '16-07-2026 23:59' });
    expect(normalizeTransaction({ _id: '1', license_plate: 'กข-1234', station: 'Station 01', lane: 3, long: 12.4, width: 2.5, hight: 4.1, pathImage: '/public/lpr.jpg', pathPCD: '/public/pcd.pcd' })).toMatchObject({ plate: 'กข-1234', lane: 3, dimensions: '12.40 × 2.50 × 4.10', hasLpr: true, hasPcd: true });
  });
});
