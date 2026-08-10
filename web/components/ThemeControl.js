import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import AppIcon from './AppIcon';
import styles from '../styles/ThemeControl.module.css';

const copy = {
  th: {
    button: 'ตั้งค่าธีมและโหมดถนอมสายตา',
    title: 'โหมดถนอมสายตา',
    palette: 'Highway Command',
    auto: 'อัตโนมัติ',
    light: 'สว่าง',
    dark: 'มืด',
    toneAuto: 'ปรับแสงเรืองอัตโนมัติ',
    tone: 'ระดับแสงเรือง',
    soft: 'นุ่ม',
    vivid: 'ชัด',
    hint: 'โหมดอัตโนมัติอิงเวลาและการตั้งค่าของอุปกรณ์',
  },
  en: {
    button: 'Theme and eye comfort settings',
    title: 'Eye comfort mode',
    palette: 'Highway Command',
    auto: 'Auto',
    light: 'Light',
    dark: 'Dark',
    toneAuto: 'Automatic glow level',
    tone: 'Glow level',
    soft: 'Soft',
    vivid: 'Vivid',
    hint: 'Auto mode follows local time and your device preference.',
  },
};

export default function ThemeControl({ compact = false }) {
  const { lang } = useLanguage();
  const labels = copy[lang] || copy.th;
  const {
    mode,
    setMode,
    resolvedTheme,
    manualTone,
    setManualTone,
    automaticTone,
    setAutomaticTone,
    effectiveTone,
  } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`${styles.root} ${compact ? styles.compact : ''}`}>
      <button
        type="button"
        className={styles.trigger}
        aria-label={labels.button}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <AppIcon name={resolvedTheme === 'dark' ? 'moon' : 'sun'} size={17} />
        {!compact && <span>{resolvedTheme === 'dark' ? labels.dark : labels.light}</span>}
      </button>

      {open && (
        <section className={styles.panel} role="dialog" aria-label={labels.title}>
          <header>
            <span className={styles.panelIcon}><AppIcon name="eye" size={18} /></span>
            <div><strong>{labels.title}</strong><small>{labels.palette}</small></div>
          </header>

          <div className={styles.modeGroup} role="group" aria-label={labels.title}>
            {[
              ['auto', 'monitor', labels.auto],
              ['light', 'sun', labels.light],
              ['dark', 'moon', labels.dark],
            ].map(([value, icon, label]) => (
              <button type="button" key={value} className={mode === value ? styles.activeMode : ''} aria-pressed={mode === value} onClick={() => setMode(value)}>
                <AppIcon name={icon} size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className={styles.toneHeader}>
            <label htmlFor="theme-tone">{labels.toneAuto}</label>
            <button type="button" role="switch" aria-checked={automaticTone} className={styles.switch} onClick={() => setAutomaticTone(!automaticTone)}><span /></button>
          </div>

          <div className={`${styles.sliderGroup} ${automaticTone ? styles.sliderDisabled : ''}`}>
            <div><label htmlFor="theme-tone">{labels.tone}</label><output htmlFor="theme-tone">{automaticTone ? effectiveTone : manualTone}%</output></div>
            <input id="theme-tone" type="range" min="20" max="100" step="1" value={automaticTone ? effectiveTone : manualTone} disabled={automaticTone} onChange={(event) => setManualTone(event.target.value)} />
            <div className={styles.rangeLabels}><span>{labels.soft}</span><span>{labels.vivid}</span></div>
          </div>

          <p>{labels.hint}</p>
        </section>
      )}
    </div>
  );
}
