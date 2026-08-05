import styles from '../styles/WorkspaceViews.module.css';

const EMPTY_HOUR = { count: 0, lprComplete: 0, lprIncomplete: 0, lprNotRead: 0 };

export function normalizeHourlyItems(items = []) {
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, ...EMPTY_HOUR }));

  items.forEach((item) => {
    const hour = Number(item?.hour ?? item?._id);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return;
    hours[hour] = {
      hour,
      count: Number(item?.count ?? item?.total ?? 0),
      lprComplete: Number(item?.lprComplete ?? item?.complete ?? 0),
      lprIncomplete: Number(item?.lprIncomplete ?? item?.incomplete ?? 0),
      lprNotRead: Number(item?.lprNotRead ?? item?.notRead ?? 0),
      successRate: Number(item?.successRate ?? 0),
    };
  });

  return hours.map((item) => ({
    ...item,
    count: Math.max(0, item.count),
    lprComplete: Math.max(0, item.lprComplete),
    lprIncomplete: Math.max(0, item.lprIncomplete),
    lprNotRead: Math.max(0, item.lprNotRead),
  }));
}

function formatValue(value) {
  return new Intl.NumberFormat().format(value);
}

export default function HourlyTrendChart({ items, mode = 'traffic', ariaLabel, labels = {} }) {
  const hours = normalizeHourlyItems(items);
  const maxValue = Math.max(1, ...hours.map((item) => item.count));

  return (
    <div className={styles.hourChart} role="img" aria-label={ariaLabel}>
      {mode === 'lpr' && <div className={styles.hourChartLegend}>
        <span><i className={styles.hourChartLegendComplete} />{labels.complete || 'ครบถ้วน'}</span>
        <span><i className={styles.hourChartLegendIncomplete} />{labels.incomplete || 'ไม่ครบถ้วน'}</span>
        <span><i className={styles.hourChartLegendNotRead} />{labels.notRead || 'ไม่อ่านป้ายทะเบียน'}</span>
      </div>}
      <div className={styles.hourChartScroll}>
        <div className={styles.hourChartPlot}>
          <div className={styles.hourChartGrid} aria-hidden="true"><span /><span /><span /><span /><span /></div>
          {hours.map((item) => {
            const total = item.count;
            const barHeight = total ? Math.max(4, total / maxValue * 100) : 0;
            const completeHeight = total ? item.lprComplete / total * 100 : 0;
            const incompleteHeight = total ? item.lprIncomplete / total * 100 : 0;
            const notReadHeight = total ? item.lprNotRead / total * 100 : 0;
            const title = mode === 'lpr'
              ? `${String(item.hour).padStart(2, '0')}:00 — ${formatValue(total)} | ${labels.complete || 'ครบถ้วน'} ${formatValue(item.lprComplete)} | ${labels.incomplete || 'ไม่ครบถ้วน'} ${formatValue(item.lprIncomplete)} | ${labels.notRead || 'ไม่อ่านป้ายทะเบียน'} ${formatValue(item.lprNotRead)} | อัตราการอ่าน ${item.successRate || (total ? Math.round(item.lprComplete / total * 100) : 0)}%`
              : `${String(item.hour).padStart(2, '0')}:00 — ${formatValue(total)}`;

            return <div className={styles.hourChartColumn} key={item.hour} title={title}>
              <div className={styles.hourChartBarArea}>
                {mode === 'lpr' ? <div className={styles.hourChartStack} style={{ height: `${barHeight}%` }}>
                  <b className={styles.hourChartSegmentComplete} style={{ height: `${completeHeight}%` }} />
                  <b className={styles.hourChartSegmentIncomplete} style={{ height: `${incompleteHeight}%` }} />
                  <b className={styles.hourChartSegmentNotRead} style={{ height: `${notReadHeight}%` }} />
                </div> : <b className={styles.hourChartSegmentTraffic} style={{ height: `${barHeight}%` }} />}
              </div>
              <span>{item.hour % 2 === 0 ? `${String(item.hour).padStart(2, '0')}:00` : ''}</span>
            </div>;
          })}
        </div>
      </div>
      <div className={styles.hourChartScale} aria-hidden="true"><span>0</span><span>{formatValue(maxValue)}</span></div>
    </div>
  );
}
