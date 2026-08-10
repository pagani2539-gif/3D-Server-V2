import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const THEME_MODE_KEY = '3d-theme-mode';
export const THEME_TONE_KEY = '3d-theme-tone';
export const THEME_TONE_AUTO_KEY = '3d-theme-tone-auto';

const ThemeContext = createContext(null);
const VALID_MODES = new Set(['auto', 'light', 'dark']);
const DEFAULT_TONE = 58;

function clampTone(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(100, Math.max(20, Math.round(number))) : DEFAULT_TONE;
}

export function resolveTheme(mode, { systemDark = false, hour = 12 } = {}) {
  if (mode === 'dark' || mode === 'light') return mode;
  return systemDark || hour >= 18 || hour < 6 ? 'dark' : 'light';
}

export function getAutomaticTone(hour = 12) {
  if (hour >= 22 || hour < 6) return 42;
  if (hour >= 18) return 62;
  return 54;
}

function applyThemeVariables(root, theme, tone) {
  const amount = clampTone(tone);
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  root.style.setProperty('--theme-tone', String(amount / 100));
  root.style.setProperty('--theme-glow-opacity', String(0.08 + (amount / 100) * 0.18));
  root.style.setProperty('--theme-ambient-opacity', String(0.03 + (amount / 100) * 0.055));
  root.style.setProperty('--theme-glow-edge-opacity', String(0.025 + (amount / 100) * 0.055));
  root.style.setProperty('--theme-dark-background', `hsl(210 58% ${3.3 + amount * 0.018}%)`);
  root.style.setProperty('--theme-dark-surface', `hsl(207 47% ${6.4 + amount * 0.028}%)`);
  root.style.setProperty('--theme-dark-surface-muted', `hsl(205 43% ${8.8 + amount * 0.035}%)`);
  root.style.setProperty('--theme-dark-border', `hsl(197 43% ${14 + amount * 0.06}%)`);

  const themeColor = theme === 'dark' ? '#04090f' : '#f3f6f8';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor);
}

export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState('auto');
  const [manualTone, setManualToneState] = useState(DEFAULT_TONE);
  const [automaticTone, setAutomaticToneState] = useState(true);
  const [resolvedTheme, setResolvedTheme] = useState('light');
  const [effectiveTone, setEffectiveTone] = useState(DEFAULT_TONE);

  useEffect(() => {
    const storedMode = window.localStorage.getItem(THEME_MODE_KEY);
    const storedTone = window.localStorage.getItem(THEME_TONE_KEY);
    const storedAutomaticTone = window.localStorage.getItem(THEME_TONE_AUTO_KEY);
    if (VALID_MODES.has(storedMode)) setModeState(storedMode);
    if (storedTone !== null) setManualToneState(clampTone(storedTone));
    if (storedAutomaticTone === 'false') setAutomaticToneState(false);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');

    const updateTheme = () => {
      const hour = new Date().getHours();
      const nextTheme = resolveTheme(mode, { systemDark: Boolean(media?.matches), hour });
      const nextTone = automaticTone ? getAutomaticTone(hour) : manualTone;
      setResolvedTheme(nextTheme);
      setEffectiveTone(nextTone);
      applyThemeVariables(document.documentElement, nextTheme, nextTone);
    };

    updateTheme();
    media?.addEventListener?.('change', updateTheme);
    const interval = window.setInterval(updateTheme, 60_000);
    return () => {
      media?.removeEventListener?.('change', updateTheme);
      window.clearInterval(interval);
    };
  }, [automaticTone, manualTone, mode]);

  useEffect(() => {
    let animationFrame = 0;
    const glow = document.getElementById('theme-cursor-glow');
    if (!glow) return undefined;

    const moveGlow = (event) => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = window.requestAnimationFrame(() => {
        glow.style.transform = `translate3d(${event.clientX - 190}px, ${event.clientY - 190}px, 0)`;
      });
    };

    window.addEventListener('pointermove', moveGlow, { passive: true });
    return () => {
      window.removeEventListener('pointermove', moveGlow);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  const setMode = useCallback((nextMode) => {
    if (!VALID_MODES.has(nextMode)) return;
    setModeState(nextMode);
    window.localStorage.setItem(THEME_MODE_KEY, nextMode);
  }, []);

  const setManualTone = useCallback((nextTone) => {
    const value = clampTone(nextTone);
    setManualToneState(value);
    window.localStorage.setItem(THEME_TONE_KEY, String(value));
  }, []);

  const setAutomaticTone = useCallback((nextValue) => {
    const value = Boolean(nextValue);
    setAutomaticToneState(value);
    window.localStorage.setItem(THEME_TONE_AUTO_KEY, String(value));
  }, []);

  const value = useMemo(() => ({
    mode,
    setMode,
    resolvedTheme,
    manualTone,
    setManualTone,
    automaticTone,
    setAutomaticTone,
    effectiveTone,
  }), [automaticTone, effectiveTone, manualTone, mode, resolvedTheme, setAutomaticTone, setManualTone, setMode]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <div id="theme-cursor-glow" className="theme-cursor-glow" aria-hidden="true" />
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
