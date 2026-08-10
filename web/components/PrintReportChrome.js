import styles from '../styles/PrintReportChrome.module.css';

const toneClass = {
  success: styles.success,
  warning: styles.warning,
  error: styles.error,
  processing: styles.processing,
  unknown: styles.unknown,
};

export default function PrintReportChrome({
  code,
  eyebrow,
  title,
  subtitle,
  agency,
  system,
  meta = [],
  legend = [],
}) {
  return <>
    <header className={styles.chrome}>
      <div className={styles.brand}>
        <span className={styles.mark}>3D</span>
        <span className={styles.brandCopy}><strong>{agency}</strong><small>{system}</small></span>
      </div>
      <div className={styles.documentIdentity}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      <div className={styles.documentCode}><span>DOCUMENT</span><strong>{code}</strong></div>
    </header>

    {(meta.length || legend.length) ? <section className={styles.context} aria-label={title}>
      {meta.length ? <dl className={styles.meta}>{meta.filter((item) => item?.value !== undefined && item?.value !== null && item?.value !== '').map((item) => <div key={`${item.label}-${item.value}`}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl> : null}
      {legend.length ? <div className={styles.legend}>{legend.map((item) => <span key={`${item.tone}-${item.label}`} className={toneClass[item.tone] || styles.unknown}><i />{item.label}</span>)}</div> : null}
    </section> : null}

    <footer className={styles.footer}><span>{agency}</span><strong>{code}</strong><span>{system}</span></footer>
  </>;
}
