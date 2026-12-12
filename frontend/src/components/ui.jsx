import { Inbox, AlertCircle, ChevronLeft, ChevronRight, Search, ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { STATUS_LABEL, STATUS_TONE } from '../utils/format'

/* Small presentational building blocks used on every page. */

export function Spinner({ large }) {
  return <div className={`spinner ${large ? 'lg' : ''}`} role="progressbar" aria-label="Loading" />
}

export function LoadingBlock({ text = 'Loading...' }) {
  return (
    <div className="loading-block">
      <Spinner large />
      <span>{text}</span>
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon size={24} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty">
      <div className="empty-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}><AlertCircle size={24} /></div>
      <h3>We could not load this</h3>
      <p>{message}</p>
      {onRetry && <button className="btn btn-outline" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function StatusBadge({ status, label }) {
  return <Badge tone={STATUS_TONE[status] || 'neutral'}>{label || STATUS_LABEL[status] || status}</Badge>
}

export function PageHeader({ title, subtitle, children, back }) {
  return (
    <>
      {back && <Link to={back.to} className="back-link"><ArrowLeft size={16} /> {back.label}</Link>}
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children && <div className="row">{children}</div>}
      </div>
    </>
  )
}

export function StatCard({ icon: Icon, label, value, tone = '' }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tone}`}><Icon size={22} /></div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </div>
  )
}

export function Avatar({ name, large }) {
  const letters = (name || '?').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
  return <div className={`avatar ${large ? 'lg' : ''}`}>{letters}</div>
}

/** Search box that waits 350 ms after the last key press before telling the page. */
export function SearchBar({ value, onChange, placeholder = 'Search...' }) {
  const [text, setText] = useState(value || '')
  useEffect(() => { setText(value || '') }, [value])
  useEffect(() => {
    if (text === (value || '')) return
    const t = setTimeout(() => onChange(text), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  return (
    <div className="searchbox">
      <Search size={18} />
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  )
}

export function Pagination({ page, pageSize, count, onChange }) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  if (count === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, count)
  // show at most 5 page numbers around the current page
  const start = Math.max(1, Math.min(page - 2, pages - 4))
  const numbers = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i)
  return (
    <div className="table-foot">
      <span className="small muted">Showing {from}-{to} of {count}</span>
      {pages > 1 && (
        <div className="pager">
          <button disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
          {numbers.map((n) => (
            <button key={n} className={n === page ? 'active' : ''} onClick={() => onChange(n)}>{n}</button>
          ))}
          <button disabled={page === pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
        </div>
      )}
    </div>
  )
}

/**
 * Generic table.
 * columns: [{ header, render: (row) => node, className }]
 */
export function DataTable({ columns, rows, loading, error, onRetry, onRowClick, empty }) {
  if (loading && rows.length === 0) return <LoadingBlock />
  if (error) return <ErrorState message={error} onRetry={onRetry} />
  if (rows.length === 0) return empty || <EmptyState title="No results" text="Try a different search or filter." />
  return (
    <div className="table-wrap" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.header} className={c.className}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={onRowClick ? 'clickable' : ''} onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((c) => <td key={c.header} className={c.className}>{c.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Icon button used for table row actions (stops the row click from firing). */
export function IconAction({ icon: Icon, label, onClick, danger, to }) {
  const common = {
    className: `btn-icon ${danger ? 'danger' : ''}`,
    title: label,
    'aria-label': label,
  }
  if (to) return <Link {...common} to={to} onClick={(e) => e.stopPropagation()}><Icon size={17} /></Link>
  return <button {...common} onClick={(e) => { e.stopPropagation(); onClick() }}><Icon size={17} /></button>
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" aria-selected={active === t.key} className={active === t.key ? 'active' : ''} onClick={() => onChange(t.key)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function DetailList({ items }) {
  return (
    <dl className="detail-grid" style={{ margin: 0 }}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || value === 0 ? value : '-'}</dd>
        </div>
      ))}
    </dl>
  )
}
