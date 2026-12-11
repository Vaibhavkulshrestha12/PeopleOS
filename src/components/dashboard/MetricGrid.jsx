const METRICS = [
  { label: "Open roles", value: "06", foot: <><span className="dot red-dot" /> 2 roles need attention</>, tone: "red", icon: "⌑" },
  { label: "Active candidates", value: "48", foot: <><span className="trend">↗ 12%</span> vs. last month</>, tone: "orange", icon: "♧" },
  { label: "Interviews this week", value: "12", foot: <>Across <strong>4 open roles</strong></>, tone: "blue", icon: "▣" },
  { label: "Time to hire", value: <>23 <small>days</small></>, foot: <><span className="trend">↓ 4 days</span> vs. last quarter</>, tone: "green", icon: "◷" },
];

export default function MetricGrid() {
  return <div className="metric-grid">{METRICS.map((metric) => (
    <article className="metric" key={metric.label}>
      <div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}>{metric.icon}</span></div>
      <div className="metric-number">{metric.value}</div><div className="metric-foot">{metric.foot}</div>
    </article>
  ))}</div>;
}
