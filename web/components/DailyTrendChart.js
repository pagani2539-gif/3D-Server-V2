import styles from '../styles/WorkspaceViews.module.css';
import AnimatedNumber from './AnimatedNumber';

export function normalizeDailyItems(items = []) {
  return items.map((item) => ({
    date: String(item?.date || ''),
    count: Math.max(0, Number(item?.count || 0)),
    lprComplete: Math.max(0, Number(item?.lprComplete || 0)),
    lprIncomplete: Math.max(0, Number(item?.lprIncomplete || 0)),
    lprNotRead: Math.max(0, Number(item?.lprNotRead || 0)),
    successRate: 0,
  })).filter((item) => item.date).map((item) => ({
    ...item,
    successRate: item.count ? Math.min(100, Math.round(item.lprComplete / item.count * 100)) : 0,
  }));
}

export function getDailyComposition(item = {}) {
  const complete = Math.max(0, Number(item.lprComplete || 0));
  const incomplete = Math.max(0, Number(item.lprIncomplete || 0));
  const notRead = Math.max(0, Number(item.lprNotRead || 0));
  const total = complete + incomplete + notRead;
  if (!total) return { complete: 0, incomplete: 0, notRead: 0 };
  return {
    complete: complete / total * 100,
    incomplete: incomplete / total * 100,
    notRead: notRead / total * 100,
  };
}

function formatValue(value) {
  return new Intl.NumberFormat().format(value);
}

export default function DailyTrendChart({ items = [], ariaLabel, emptyLabel = 'ไม่มีข้อมูลในช่วงเวลานี้', labels = { complete: 'ครบถ้วน', incomplete: 'ไม่ครบถ้วน', notRead: 'ไม่อ่านป้ายทะเบียน' } }) {
  const daily = normalizeDailyItems(items);
  const maxValue = Math.max(1, ...daily.map((item) => item.count));

  return <div className={styles.dailyChart} role="img" aria-label={ariaLabel}>
    {daily.length ? <div className={styles.dailyChartLegend} aria-hidden="true"><span><i className={styles.dailyLegendComplete} />{labels.complete}</span><span><i className={styles.dailyLegendIncomplete} />{labels.incomplete}</span><span><i className={styles.dailyLegendNotRead} />{labels.notRead}</span></div> : null}
    {daily.length ? <div className={styles.dailyChartScroll}>
      <div className={styles.dailyChartPlot}>
        <div className={styles.dailyChartGrid} aria-hidden="true"><span /><span /><span /><span /><span /></div>
        {daily.map((item) => {
          const composition = getDailyComposition(item);
          return <div className={styles.dailyChartColumn} key={item.date} title={`${item.date} — ${formatValue(item.count)} | ${labels.complete} ${Math.round(composition.complete)}% | ${labels.incomplete} ${Math.round(composition.incomplete)}% | ${labels.notRead} ${Math.round(composition.notRead)}%`}>
            <div className={styles.dailyChartBarArea}><div className={styles.dailyChartStack} style={{ height: `${Math.max(4, item.count / maxValue * 100)}%` }}><i className={styles.dailyChartSegmentComplete} style={{ height: `${composition.complete}%` }} /><i className={styles.dailyChartSegmentIncomplete} style={{ height: `${composition.incomplete}%` }} /><i className={styles.dailyChartSegmentNotRead} style={{ height: `${composition.notRead}%` }} /></div></div>
            <span>{item.date.slice(5)}</span>
            <small><AnimatedNumber value={item.successRate} formatter={(value) => `${Math.round(value)}%`} /></small>
          </div>;
        })}
      </div>
    </div> : <div className={styles.empty}>{emptyLabel}</div>}
    {daily.length ? <table className={styles.visuallyHidden}>
      <caption>{ariaLabel}</caption>
      <thead><tr><th>Date</th><th>Total</th><th>{labels.complete}</th><th>{labels.incomplete}</th><th>{labels.notRead}</th><th>Success rate</th></tr></thead>
      <tbody>{daily.map((item) => <tr key={`daily-table-${item.date}`}><td>{item.date}</td><td>{item.count}</td><td>{item.lprComplete}</td><td>{item.lprIncomplete}</td><td>{item.lprNotRead}</td><td>{item.successRate}%</td></tr>)}</tbody>
    </table> : null}
    <div className={styles.dailyChartScale} aria-hidden="true"><span>0</span><span>{formatValue(maxValue)}</span></div>
  </div>;
}
