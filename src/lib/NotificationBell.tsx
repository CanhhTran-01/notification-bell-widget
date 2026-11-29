import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getAction } from './api'
import { useNotificationContext } from './context'
import { useNotificationPage } from './useNotificationPage'
import type { NotificationItem } from './types'

type Tab = 'all' | 'unread'

function BellIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0v3.4c0 1.1-.4 2.2-1.2 3L3.5 16h17l-1.3-1.6a4.6 4.6 0 0 1-1.2-3V8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M9.3 19a2.8 2.8 0 0 0 5.4 0M12 2V1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function CloseIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function formatTime(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value) // LocalDateTime without a zone is interpreted in the browser's local time.
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(date)
}

function displayText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function NotificationRow({ item, busy, onSelect }: { item: NotificationItem; busy: boolean; onSelect: (item: NotificationItem) => void }) {
  const title = displayText(item.payload?.title) || displayText(item.eventType)?.replaceAll('_', ' ') || 'Thông báo mới'
  const message = displayText(item.payload?.message) || 'Có thông báo dành cho bạn.'
  const action = getAction(item.payload)

  return (
    <button type="button" className={`nbw-item ${item.isRead ? 'nbw-item-read' : 'nbw-item-unread'}`} onClick={() => onSelect(item)} disabled={busy}>
      <span className="nbw-item-icon" aria-hidden="true"><BellIcon /></span>
      <span className="nbw-item-body">
        <span className="nbw-item-heading"><strong>{title}</strong>{!item.isRead && <span className="nbw-unread-dot" aria-label="Chưa đọc" />}</span>
        <span className="nbw-item-message">{message}</span>
        <span className="nbw-item-meta"><time dateTime={item.createdAt || undefined}>{formatTime(item.createdAt || item.sentAt)}</time>{action && <span className="nbw-action-hint">Xem chi tiết <ArrowIcon /></span>}</span>
      </span>
    </button>
  )
}

function Tabs({ value, onChange }: { value: Tab; onChange: (value: Tab) => void }) {
  return <div className="nbw-tabs" role="tablist" aria-label="Lọc thông báo">
    <button type="button" role="tab" aria-selected={value === 'all'} className={value === 'all' ? 'nbw-tab-active' : ''} onClick={() => onChange('all')}>Tất cả</button>
    <button type="button" role="tab" aria-selected={value === 'unread'} className={value === 'unread' ? 'nbw-tab-active' : ''} onClick={() => onChange('unread')}>Chưa đọc</button>
  </div>
}

function StatusBlock({ kind, message, onRetry }: { kind: 'loading' | 'empty' | 'error'; message?: string | null; onRetry?: () => void }) {
  return <div className={`nbw-status nbw-status-${kind}`} role={kind === 'error' ? 'alert' : undefined}>
    <span className="nbw-status-icon" aria-hidden="true">{kind === 'loading' ? <span className="nbw-spinner" /> : kind === 'empty' ? '✦' : '!'}</span>
    <strong>{kind === 'loading' ? 'Đang tải thông báo…' : kind === 'empty' ? 'Chưa có thông báo' : 'Không thể tải thông báo'}</strong>
    <p>{message || (kind === 'empty' ? 'Thông báo mới sẽ xuất hiện tại đây.' : kind === 'error' ? 'Vui lòng thử lại sau ít phút.' : '')}</p>
    {kind === 'error' && onRetry && <button type="button" className="nbw-retry" onClick={onRetry}>Thử lại</button>}
  </div>
}

function Feed({ tab, pageNumber, pageSize, onSelect, busyId }: { tab: Tab; pageNumber: number; pageSize: number; onSelect: (item: NotificationItem) => void; busyId: string | null }) {
  const { apiBaseUrl, recipientId } = useNotificationContext()
  const [retry, setRetry] = useState(0)
  const result = useNotificationPage(apiBaseUrl, recipientId, tab === 'unread', pageNumber, pageSize, retry)
  if (result.status === 'loading') return <StatusBlock kind="loading" />
  if (result.status === 'error') return <StatusBlock kind="error" message={result.error} onRetry={() => setRetry((value) => value + 1)} />
  if (!result.data?.content.length) return <StatusBlock kind="empty" message={tab === 'unread' ? 'Bạn đã xem hết các thông báo chưa đọc.' : undefined} />
  return <div className="nbw-list">{result.data.content.map((item) => <NotificationRow key={item.id} item={item} busy={busyId === item.id} onSelect={onSelect} />)}</div>
}

function ReadAllButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return <button type="button" className="nbw-read-all" onClick={onClick} disabled={busy}>{busy ? 'Đang cập nhật…' : 'Đánh dấu tất cả đã đọc'}</button>
}

function pageChoices(current: number, total: number): (number | 'ellipsis')[] {
  const pages = [...new Set([0, current - 1, current, current + 1, total - 1])]
    .filter((number) => number >= 0 && number < total)
    .sort((left, right) => left - right)
  return pages.flatMap((number, index) => index > 0 && number - pages[index - 1] > 1 ? ['ellipsis' as const, number] : [number])
}

function HistoryDialog({ onClose, tab, onTabChange }: { onClose: () => void; tab: Tab; onTabChange: (tab: Tab) => void }) {
  const context = useNotificationContext()
  const [pageNumber, setPageNumber] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [readAllBusy, setReadAllBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const [retry, setRetry] = useState(0)
  const result = useNotificationPage(context.apiBaseUrl, context.recipientId, tab === 'unread', pageNumber, 20, retry)

  useEffect(() => {
    closeRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return }
      if (event.key !== 'Tab') return
      const buttons = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || [])]
      const first = buttons[0]
      const last = buttons.at(-1)
      if (!first || !last) return
      if (!dialogRef.current?.contains(document.activeElement)) {
        (event.shiftKey ? last : first).focus()
        event.preventDefault()
      } else if (event.shiftKey && document.activeElement === first) {
        last.focus()
        event.preventDefault()
      } else if (!event.shiftKey && document.activeElement === last) {
        first.focus()
        event.preventDefault()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener('keydown', onKeyDown) }
  }, [onClose])

  async function selectItem(item: NotificationItem) {
    if (busyId) return
    setActionError(null)
    setBusyId(item.id)
    try {
      if (!item.isRead) await context.markRead(item.id)
      const action = getAction(item.payload)
      if (action && context.onNavigate) await context.onNavigate(action)
      if (action && context.onNavigate) onClose()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Không thể mở thông báo.')
    } finally {
      setBusyId(null)
    }
  }

  async function readAll() {
    setActionError(null)
    setReadAllBusy(true)
    try { await context.markAllRead() } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.')
    } finally { setReadAllBusy(false) }
  }

  function changeTab(value: Tab) { onTabChange(value); setPageNumber(0); setActionError(null) }

  const page = result.data?.page
  return createPortal(
    <div className="nbw-root" data-theme={context.theme}>
      <div className="nbw-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
        <section ref={dialogRef} className="nbw-dialog" role="dialog" aria-modal="true" aria-labelledby="nbw-dialog-title">
          <div className="nbw-dialog-head">
            <div><span className="nbw-kicker">LỊCH SỬ HOẠT ĐỘNG</span><h2 id="nbw-dialog-title">Thông báo của bạn</h2><p>Xem lại mọi cập nhật dành cho bạn.</p></div>
            <button ref={closeRef} type="button" className="nbw-icon-button nbw-close" onClick={onClose} aria-label="Đóng lịch sử"><CloseIcon /></button>
          </div>
          <div className="nbw-dialog-tools"><Tabs value={tab} onChange={changeTab} /><ReadAllButton onClick={readAll} busy={readAllBusy} /></div>
          {actionError && <div className="nbw-inline-error" role="alert">{actionError}</div>}
          <div className="nbw-dialog-content">
            {result.status === 'loading' ? <StatusBlock kind="loading" /> : result.status === 'error' ? <StatusBlock kind="error" message={result.error} onRetry={() => setRetry((value) => value + 1)} /> : result.data?.content.length ? <div className="nbw-list">{result.data.content.map((item) => <NotificationRow key={item.id} item={item} busy={busyId === item.id} onSelect={selectItem} />)}</div> : <StatusBlock kind="empty" message={tab === 'unread' ? 'Bạn đã xem hết các thông báo chưa đọc.' : undefined} />}
          </div>
          <div className="nbw-dialog-footer">
            <span>{page && page.totalElements > 0 ? `${page.totalElements} thông báo · Trang ${page.number + 1}/${page.totalPages}` : 'Lịch sử thông báo'}</span>
            <div className="nbw-pagination">
              <button type="button" onClick={() => setPageNumber((value) => Math.max(0, value - 1))} disabled={result.status !== 'success' || pageNumber === 0}>Trước</button>
              {page && pageChoices(page.number, page.totalPages).map((choice, index) => choice === 'ellipsis'
                ? <span key={`ellipsis-${index}`} className="nbw-page-ellipsis" aria-hidden="true">…</span>
                : <button key={choice} type="button" className="nbw-page-number" aria-label={`Trang ${choice + 1}`} aria-current={choice === page.number ? 'page' : undefined} onClick={() => setPageNumber(choice)} disabled={result.status !== 'success'}>{choice + 1}</button>)}
              <button type="button" onClick={() => setPageNumber((value) => value + 1)} disabled={result.status !== 'success' || !page || page.number + 1 >= page.totalPages}>Tiếp <ArrowIcon /></button>
            </div>
          </div>
        </section>
      </div>
    </div>, document.body,
  )
}

function Popover({ onHistory }: { onHistory: () => void }) {
  const context = useNotificationContext()
  const [tab, setTab] = useState<Tab>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [readAllBusy, setReadAllBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  async function selectItem(item: NotificationItem) {
    if (busyId) return
    setActionError(null)
    setBusyId(item.id)
    try {
      if (!item.isRead) await context.markRead(item.id)
      const action = getAction(item.payload)
      if (action && context.onNavigate) await context.onNavigate(action)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Không thể mở thông báo.')
    } finally { setBusyId(null) }
  }

  async function readAll() {
    setActionError(null)
    setReadAllBusy(true)
    try { await context.markAllRead() } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Không thể cập nhật thông báo.')
    } finally { setReadAllBusy(false) }
  }

  return <section className="nbw-popover" role="dialog" aria-label="Thông báo">
    <div className="nbw-popover-head"><div><span className="nbw-kicker">HỘP THƯ CỦA BẠN</span><h2>Thông báo</h2></div><span className="nbw-count-pill">{context.countStatus === 'success' ? `${context.unreadCount} chưa đọc` : 'Đang đồng bộ'}</span></div>
    <div className="nbw-popover-tools"><Tabs value={tab} onChange={setTab} /><ReadAllButton onClick={readAll} busy={readAllBusy} /></div>
    {context.countError && <div className="nbw-inline-error" role="alert">Badge: {context.countError} <button type="button" onClick={context.refresh}>Thử lại</button></div>}
    {context.streamStatus === 'reconnecting' && <div className="nbw-stream-note">Đang kết nối lại thời gian thực. Lịch sử vẫn có thể xem.</div>}
    {actionError && <div className="nbw-inline-error" role="alert">{actionError}</div>}
    <div className="nbw-popover-content"><Feed key={`${tab}:${context.revision}`} tab={tab} pageNumber={0} pageSize={8} onSelect={selectItem} busyId={busyId} /></div>
    <button type="button" className="nbw-history-link" onClick={onHistory}>Xem thông báo trước đó <ArrowIcon /></button>
  </section>
}

function BellSession() {
  const context = useNotificationContext()
  const [open, setOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyTab, setHistoryTab] = useState<Tab>('all')
  const rootRef = useRef<HTMLDivElement>(null)
  const bellRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onMouseDown = (event: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false) }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); bellRef.current?.focus() } }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('mousedown', onMouseDown); document.removeEventListener('keydown', onKeyDown) }
  }, [open])

  function closeHistory() { setHistoryOpen(false); bellRef.current?.focus() }

  return <>
    <div className="nbw-root" data-theme={context.theme}>
      <div className="nbw-anchor" ref={rootRef}>
        <button ref={bellRef} type="button" className="nbw-bell" aria-label={`Thông báo${context.countStatus === 'success' ? `, ${context.unreadCount} chưa đọc` : ''}`} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((value) => !value)} disabled={!context.recipientId}>
          <BellIcon />{context.unreadCount > 0 && <span className="nbw-badge">{context.unreadCount > 99 ? '99+' : context.unreadCount}</span>}
          {context.countStatus === 'error' && <span className="nbw-badge-error" aria-hidden="true" />}
        </button>
        {open && <Popover onHistory={() => { setOpen(false); setHistoryTab('all'); setHistoryOpen(true) }} />}
      </div>
    </div>
    {historyOpen && <HistoryDialog key={context.revision} onClose={closeHistory} tab={historyTab} onTabChange={setHistoryTab} />}
  </>
}

export function NotificationBell() {
  const { apiBaseUrl, recipientId } = useNotificationContext()
  return <BellSession key={`${apiBaseUrl}\u0000${recipientId}`} />
}
