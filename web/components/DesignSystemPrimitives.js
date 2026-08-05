import { forwardRef } from 'react';
import AppIcon from './AppIcon';
import AnimatedNumber from './AnimatedNumber';
import styles from '../styles/DesignSystem.module.css';

const toneClass = {
  success: styles.metricSuccess,
  warning: styles.metricWarning,
  processing: styles.metricProcessing,
  error: styles.metricError,
};

const badgeClass = {
  success: styles.badgeSuccess,
  warning: styles.badgeWarning,
  processing: styles.badgeProcessing,
  error: styles.badgeError,
  unknown: styles.badgeUnknown,
};

export function PageHeader({ eyebrow, title, subtitle, actions, className = '' }) {
  return <header className={`${styles.pageHeader} ${className}`.trim()}>
    <div className={styles.pageHeaderCopy}>
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <h1 className={styles.pageTitle}>{title}</h1>
      {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
    </div>
    {actions ? <div className={styles.pageHeaderActions}>{actions}</div> : null}
  </header>;
}

export function PanelCard({ eyebrow, title, actions, children, as: Tag = 'article', className = '' }) {
  return <Tag className={`${styles.panel} ${className}`.trim()}>
    {(eyebrow || title || actions) ? <header className={styles.panelHeader}>
      <div className={styles.panelHeading}>
        {eyebrow ? <p className={styles.panelEyebrow}>{eyebrow}</p> : null}
        {title ? <h2 className={styles.panelTitle}>{title}</h2> : null}
      </div>
      {actions ? <div className={styles.panelActions}>{actions}</div> : null}
    </header> : null}
    <div className={styles.panelBody}>{children}</div>
  </Tag>;
}

export function MetricCard({ icon, label, value, animatedValue, valueFormatter, animationDuration = 500, meta, tone = 'neutral', onClick, className = '' }) {
  const Tag = onClick ? 'button' : 'article';
  const toneName = toneClass[tone] || '';
  const toneMarker = `dsMetricTone-${tone}`;
  const displayValue = animatedValue === undefined
    ? value
    : <AnimatedNumber value={animatedValue} formatter={valueFormatter} duration={animationDuration}/>;
  return <Tag type={onClick ? 'button' : undefined} className={`${styles.metric} ${toneName} dsMetricCard ${toneMarker} ${onClick ? styles.metricInteractive : ''} ${className}`.trim()} onClick={onClick}>
    {icon ? <span className={styles.metricIcon}><AppIcon name={icon} size={18}/></span> : null}
    <span className={styles.metricContent}>
      <span className={`${styles.metricLabel} dsMetricLabel`}>{label}</span>
      <strong className={`${styles.metricValue} dsMetricValue`}>{displayValue}</strong>
      {meta ? <small className={`${styles.metricMeta} dsMetricMeta`}>{meta}</small> : null}
    </span>
  </Tag>;
}

export function DesignButton({ children, icon, busy = false, variant = 'secondary', type = 'button', className = '', ...props }) {
  const variantClass = variant === 'primary' ? styles.buttonPrimary : variant === 'danger' ? styles.buttonDanger : styles.buttonSecondary;
  return <button type={type} className={`${styles.button} ${variantClass} ${className}`.trim()} {...props} aria-busy={busy || props['aria-busy'] || undefined}>
    {busy ? <span className={styles.buttonSpinner}><AppIcon name="refresh" size={16}/></span> : icon ? <AppIcon name={icon} size={16}/> : null}
    {children}
  </button>;
}

export const DesignIconButton = forwardRef(function DesignIconButton({ label, icon, className = '', ...props }, ref) {
  return <button ref={ref} type="button" className={`${styles.iconButton} ${className}`.trim()} aria-label={label} {...props}><AppIcon name={icon} size={17}/></button>;
});

export function DesignField({ label, hint, error, required = false, className = '', children }) {
  return <label className={`${styles.field} ${className}`.trim()}>
    <span className={styles.fieldLabel}>{label}{required ? <em className={styles.fieldRequired} aria-hidden="true">*</em> : null}</span>
    {children}
    {error ? <small className={styles.fieldError} role="alert">{error}</small> : hint ? <small className={styles.fieldHint}>{hint}</small> : null}
  </label>;
}

export function StatusBadge({ status = 'unknown', icon, children, className = '' }) {
  return <span className={`${styles.badge} ${badgeClass[status] || styles.badgeUnknown} ${className}`.trim()}>
    {icon ? <AppIcon name={icon} size={13}/> : null}
    {children}
  </span>;
}

export function StateMessage({ kind = 'empty', icon = 'info', title, children, action }) {
  return <div className={`${styles.state} ${kind === 'error' ? styles.stateError : kind === 'loading' ? styles.stateLoading : kind === 'success' ? styles.stateSuccess : ''}`.trim()} role={kind === 'error' ? 'alert' : 'status'}>
    <AppIcon name={icon} size={24} className={styles.stateIcon}/>
    {title ? <strong className={styles.stateTitle}>{title}</strong> : null}
    {children ? <span className={styles.stateBody}>{children}</span> : null}
    {action}
  </div>;
}

export function DataTable({ headers, children, className = '', ...props }) {
  return <table className={`${styles.table} ${className}`.trim()} {...props}>
    <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
    <tbody>{children}</tbody>
  </table>;
}

export function DetailDrawer({ title, eyebrow, children, onClose, closeLabel = 'Close' }) {
  return <div className={styles.drawerBackdrop} role="dialog" aria-modal="true">
    <aside className={styles.drawer}>
      <header className={styles.drawerHeader}>
        <div>
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h2 className={styles.panelTitle}>{title}</h2>
        </div>
        <DesignIconButton label={closeLabel} icon="close" onClick={onClose}/>
      </header>
      <div className={styles.drawerBody}>{children}</div>
    </aside>
  </div>;
}
