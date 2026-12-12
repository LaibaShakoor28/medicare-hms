import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { useToast } from '../context/UiContext'
import { usePagedList } from '../hooks/usePagedList'
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination } from '../components/ui'
import { NOTIF_ICON } from '../components/Navbar'
import { fmtDateTime, timeAgo } from '../utils/format'

export default function Notifications() {
  const toast = useToast()
  const navigate = useNavigate()
  const list = usePagedList(api.notifications.list, { is_read: '' }, {}, 12)

  const open = async (n) => {
    if (!n.is_read) await api.notifications.read(n.id).catch(() => {})
    if (n.link) navigate(n.link); else list.reload()
  }
  const markAll = async () => { await api.notifications.readAll(); toast.success('All notifications marked as read.'); list.reload() }
  const remove = async (e, n) => {
    e.stopPropagation()
    try { await api.notifications.remove(n.id); list.reload() } catch (err) { toast.error(err.message) }
  }

  return (
    <>
      <PageHeader title="Notifications" subtitle="Updates about appointments and registrations.">
        <button className="btn btn-outline" onClick={markAll}><CheckCheck size={16} /> Mark all as read</button>
      </PageHeader>
      <div className="card">
        <div className="toolbar">
          <select className="select" value={list.filters.is_read} onChange={(e) => list.setFilter('is_read', e.target.value)} aria-label="Filter notifications">
            <option value="">All notifications</option>
            <option value="false">Unread only</option>
            <option value="true">Read only</option>
          </select>
        </div>
        {list.loading && list.rows.length === 0 ? <LoadingBlock /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> :
          list.rows.length === 0 ? <EmptyState icon={Bell} title="No notifications" text="You will see appointment updates and reminders here." /> : (
            <div>
              {list.rows.map((n) => {
                const Icon = NOTIF_ICON[n.type] || Bell
                return (
                  <div key={n.id} role="button" tabIndex={0} className={`notif-item ${n.is_read ? '' : 'unread'}`} style={{ alignItems: 'center' }}
                    onClick={() => open(n)} onKeyDown={(e) => e.key === 'Enter' && open(n)}>
                    <span className={`dot ${n.is_read ? 'read' : ''}`} style={{ marginTop: 0 }} />
                    <Icon size={20} style={{ color: 'var(--navy-700)', flex: 'none' }} />
                    <div className="grow">
                      <div className="strong">{n.title}</div>
                      <div className="muted">{n.message}</div>
                      <div className="small faint" title={fmtDateTime(n.created_at)}>{timeAgo(n.created_at)}</div>
                    </div>
                    <button className="btn-icon danger" aria-label="Delete notification" onClick={(e) => remove(e, n)}><Trash2 size={17} /></button>
                  </div>
                )
              })}
            </div>
          )}
        <Pagination page={list.page} pageSize={list.pageSize} count={list.count} onChange={list.setPage} />
      </div>
    </>
  )
}
