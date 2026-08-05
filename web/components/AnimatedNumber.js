import { useEffect, useRef, useState } from 'react';

function isFiniteNumber(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}
function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutCubic(value) {
  return 1 - ((1 - value) ** 3);
}

export function formatAnimatedNumber(value, { locale = 'en-US', maximumFractionDigits = 0, minimumFractionDigits = 0 } = {}) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits, minimumFractionDigits }).format(value);
}

export default function AnimatedNumber({ value, formatter, duration = 500, animateOnMount = false, className = '' }) {
  const target = isFiniteNumber(value) ? Number(value) : null;
  const initial = target === null ? null : (animateOnMount ? 0 : target);
  const [display, setDisplay] = useState(initial);
  const previousTarget = useRef(initial);

  useEffect(() => {
    if (target === null) {
      previousTarget.current = null;
      setDisplay(null);
      return undefined;
    }

    const from = isFiniteNumber(previousTarget.current) ? Number(previousTarget.current) : target;
    const animationDuration = prefersReducedMotion() ? 0 : duration;
    previousTarget.current = target;

    if (animationDuration <= 0 || from === target) {
      setDisplay(target);
      return undefined;
    }

    let frameId;
    const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const step = (now) => {
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / animationDuration);
      setDisplay(from + ((target - from) * easeOutCubic(progress)));
      if (progress < 1) frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [duration, target]);

  if (display === null) return <span className={className}>—</span>;
  const text = formatter ? formatter(display) : formatAnimatedNumber(display);
  return <span className={className}>{text}</span>;
}
