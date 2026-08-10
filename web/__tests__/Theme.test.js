import { getAutomaticTone, resolveTheme } from '../lib/theme';

describe('theme resolution', () => {
  test('manual mode always wins', () => {
    expect(resolveTheme('dark', { systemDark: false, hour: 12 })).toBe('dark');
    expect(resolveTheme('light', { systemDark: true, hour: 23 })).toBe('light');
  });

  test('auto mode follows device preference and local night hours', () => {
    expect(resolveTheme('auto', { systemDark: true, hour: 12 })).toBe('dark');
    expect(resolveTheme('auto', { systemDark: false, hour: 21 })).toBe('dark');
    expect(resolveTheme('auto', { systemDark: false, hour: 10 })).toBe('light');
  });

  test('late-night automatic tone is softer than early evening', () => {
    expect(getAutomaticTone(23)).toBeLessThan(getAutomaticTone(19));
  });
});
