import Icon from './Icon.jsx'

export default function StatCard({ label, value, detail, icon, tone = 'green' }) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon"><Icon name={icon} size={18} /></span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  )
}
