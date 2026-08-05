import { getDailyComposition, normalizeDailyItems } from '../components/DailyTrendChart';
import { normalizeHourlyItems } from '../components/HourlyTrendChart';

describe('report chart data contracts', () => {
  test('normalizes daily summary data and removes invalid dates', () => {
    expect(normalizeDailyItems([
      { date: '2026-07-24', count: 100, lprComplete: 80, successRate: 80 },
      { date: '', count: 10 },
    ])).toEqual([{ date: '2026-07-24', count: 100, lprComplete: 80, lprIncomplete: 0, lprNotRead: 0, successRate: 80 }]);
  });

  test('daily composition fills 100 percent across all statuses', () => {
    const composition = getDailyComposition({ lprComplete: 90, lprIncomplete: 5, lprNotRead: 5 });
    expect(composition.complete + composition.incomplete + composition.notRead).toBe(100);
  });

  test('keeps a stable 24-hour axis and clamps negative values', () => {
    const hours = normalizeHourlyItems([{ hour: 10, count: 12, lprComplete: 9, successRate: 75 }, { hour: 3, count: -2 }]);
    expect(hours).toHaveLength(24);
    expect(hours[10]).toMatchObject({ hour: 10, count: 12, lprComplete: 9, successRate: 75 });
    expect(hours[3].count).toBe(0);
  });
});
