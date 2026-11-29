import { useCallback, useEffect, useRef, useState } from 'react'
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

  return (
    <button type="button" className={`nbw-item ${item.isRead ? 'nbw-item-read' : 'nbw-item-unread'}${busy ? ' nbw-item-busy' : ''}`} onClick={() => onSelect(item)} disabled={busy} aria-busy={busy}>
      <span className="nbw-item-icon" aria-hidden="true"><BellIcon /></span>
      <span className="nbw-item-body">
        <span className="nbw-item-heading"><strong>{title}</strong>{!item.isRead && <span className="nbw-unread-dot" aria-label="Chưa đọc" />}</span>
        <span className="nbw-item-message">{message}</span>
        <span className="nbw-item-meta"><time dateTime={item.createdAt || undefined}>{formatTime(item.createdAt || item.sentAt)}</time></span>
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

function LoadingSkeleton({ rows = 6 }: { rows?: number }) {
  return <div className="nbw-skeleton-list" role="status" aria-label="Đang tải thông báo">
    {Array.from({ length: rows }, (_, index) => <div className="nbw-skeleton-row" key={index} aria-hidden="true">
      <span className="nbw-skeleton-avatar nbw-shimmer" />
      <span className="nbw-skeleton-copy"><span className="nbw-skeleton-line nbw-skeleton-title nbw-shimmer" /><span className="nbw-skeleton-line nbw-shimmer" /><span className="nbw-skeleton-line nbw-skeleton-short nbw-shimmer" /></span>
    </div>)}
  </div>
}

function StatusBlock({ kind, message, onRetry }: { kind: 'empty' | 'error'; message?: string | null; onRetry?: () => void }) {
  return <div className={`nbw-status nbw-status-${kind}`} role={kind === 'error' ? 'alert' : undefined}>
    <span className="nbw-status-icon" aria-hidden="true">{kind === 'empty' ? <BellIcon /> : '!'}</span>
    <strong>{kind === 'empty' ? 'Chưa có thông báo' : 'Không thể tải thông báo'}</strong>
    <p>{message || (kind === 'empty' ? 'Thông báo mới sẽ xuất hiện tại đây.' : 'Vui lòng thử lại sau ít phút.')}</p>
    {kind === 'error' && onRetry && <button type="button" className="nbw-retry" onClick={onRetry}>Thử lại</button>}
  </div>
}

function Feed({ tab, pageNumber, pageSize, onSelect, busyId }: { tab: Tab; pageNumber: number; pageSize: number; onSelect: (item: NotificationItem) => void; busyId: string | null }) {
  const { apiBaseUrl, recipientId, revision } = useNotificationContext()
  const [retry, setRetry] = useState(0)
  const result = useNotificationPage(apiBaseUrl, recipientId, tab === 'unread', pageNumber, pageSize, retry, revision)
  return <div className={`nbw-feed${result.status === 'refreshing' ? ' nbw-feed-refreshing' : ''}`} aria-busy={result.status === 'loading' || result.status === 'refreshing'}>
    {result.status === 'loading' ? <LoadingSkeleton /> : result.status === 'error' ? <StatusBlock kind="error" message={result.error} onRetry={() => setRetry((value) => value + 1)} /> : result.data?.content.length ? <div className="nbw-list">{result.data.content.map((item) => <NotificationRow key={item.id} item={item} busy={busyId === item.id} onSelect={onSelect} />)}</div> : <StatusBlock kind="empty" message={tab === 'unread' ? 'Bạn đã xem hết các thông báo chưa đọc.' : undefined} />}
  </div>
}

function ReadAllButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return <button type="button" className="nbw-read-all" onClick={onClick} disabled={busy} aria-busy={busy} aria-label={busy ? 'Đang cập nhật thông báo' : 'Đánh dấu tất cả đã đọc'}>
    {busy ? <span className="nbw-read-all-skeleton nbw-shimmer" aria-hidden="true" /> : 'Đánh dấu tất cả đã đọc'}
  </button>
}

function pageChoices(current: number, total: number): (number | 'ellipsis')[] {
  const pages = [...new Set([0, current - 1, current, current + 1, total - 1])]
    .filter((number) => number >= 0 && number < total)
    .sort((left, right) => left - right)
  return pages.flatMap((number, index) => index > 0 && number - pages[index - 1] > 1 ? ['ellipsis' as const, number] : [number])
}

function HistoryDialog({ onClose, tab, onTabChange, fontFamily }: { onClose: () => void; tab: Tab; onTabChange: (tab: Tab) => void; fontFamily?: string }) {
  const context = useNotificationContext()
  const [location, setLocation] = useState({ revision: context.revision, pageNumber: 0 })
  const pageNumber = location.revision === context.revision ? location.pageNumber : 0
  const [busyId, setBusyId] = useState<string | null>(null)
  const [readAllBusy, setReadAllBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closingRef = useRef(false)
  const [retry, setRetry] = useState(0)
  const result = useNotificationPage(context.apiBaseUrl, context.recipientId, tab === 'unread', pageNumber, 20, retry, context.revision)

  const requestClose = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    setClosing(true)
    closeTimer.current = setTimeout(onClose, 180)
  }, [onClose])

  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current) }, [])
  useEffect(() => { if (contentRef.current) contentRef.current.scrollTop = 0 }, [pageNumber, tab])

  useEffect(() => {
    closeRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { requestClose(); return }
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
  }, [requestClose])

  async function selectItem(item: NotificationItem) {
    if (busyId) return
    setActionError(null)
    setBusyId(item.id)
    try {
      if (!item.isRead) await context.markRead(item.id)
      const action = getAction(item.payload)
      if (action && context.onNavigate) await context.onNavigate(action)
      if (action && context.onNavigate) requestClose()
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

  function changeTab(value: Tab) { onTabChange(value); setLocation({ revision: context.revision, pageNumber: 0 }); setActionError(null) }
  function changePage(value: number) { setLocation({ revision: context.revision, pageNumber: value }) }

  const page = result.data?.page
  return createPortal(
    <div className="nbw-root" data-theme={context.theme} style={{ fontFamily }}>
      <div className="nbw-overlay" data-state={closing ? 'closing' : 'open'} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose() }}>
        <section ref={dialogRef} className="nbw-dialog" data-state={closing ? 'closing' : 'open'} role="dialog" aria-modal="true" aria-labelledby="nbw-dialog-title">
          <div className="nbw-dialog-head">
            <h2 id="nbw-dialog-title">Lịch sử thông báo</h2>
            <button ref={closeRef} type="button" className="nbw-icon-button nbw-close" onClick={requestClose} aria-label="Đóng lịch sử"><CloseIcon /></button>
          </div>
          <div className="nbw-dialog-tools"><Tabs value={tab} onChange={changeTab} /><ReadAllButton onClick={readAll} busy={readAllBusy} /></div>
          {actionError && <div className="nbw-inline-error" role="alert">{actionError}</div>}
          <div ref={contentRef} className="nbw-dialog-content" aria-busy={result.status === 'loading' || result.status === 'refreshing'}>
            <div className={`nbw-feed${result.status === 'refreshing' ? ' nbw-feed-refreshing' : ''}`}>
              {result.status === 'loading' ? <LoadingSkeleton rows={8} /> : result.status === 'error' ? <StatusBlock kind="error" message={result.error} onRetry={() => setRetry((value) => value + 1)} /> : result.data?.content.length ? <div className="nbw-list">{result.data.content.map((item) => <NotificationRow key={item.id} item={item} busy={busyId === item.id} onSelect={selectItem} />)}</div> : <StatusBlock kind="empty" message={tab === 'unread' ? 'Bạn đã xem hết các thông báo chưa đọc.' : undefined} />}
            </div>
          </div>
          <div className="nbw-dialog-footer">
            <span className="nbw-footer-summary">{result.status === 'loading' ? <span className="nbw-footer-skeleton nbw-shimmer" role="status" aria-label="Đang tải trang" /> : page && page.totalElements > 0 ? `${page.totalElements} thông báo · Trang ${pageNumber + 1}/${page.totalPages}` : 'Lịch sử thông báo'}</span>
            <div className="nbw-pagination">
              <button type="button" onClick={() => changePage(Math.max(0, pageNumber - 1))} disabled={result.status !== 'success' || pageNumber === 0}>Trước</button>
              {page && pageChoices(page.number, page.totalPages).map((choice, index) => choice === 'ellipsis'
                ? <span key={`ellipsis-${index}`} className="nbw-page-ellipsis" aria-hidden="true">…</span>
                : <button key={choice} type="button" className="nbw-page-number" aria-label={`Trang ${choice + 1}`} aria-current={choice === pageNumber ? 'page' : undefined} onClick={() => changePage(choice)} disabled={result.status !== 'success'}>{choice + 1}</button>)}
              {!page && <span className="nbw-page-skeleton nbw-shimmer" aria-hidden="true" />}
              <button type="button" onClick={() => changePage(pageNumber + 1)} disabled={result.status !== 'success' || !page || pageNumber + 1 >= page.totalPages}>Tiếp <ArrowIcon /></button>
            </div>
          </div>
        </section>
      </div>
    </div>, document.body,
  )
}

function Popover({ open, onHistory }: { open: boolean; onHistory: () => void }) {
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

  return <section className="nbw-popover" data-state={open ? 'open' : 'closing'} role="dialog" aria-label="Thông báo" inert={!open}>
    <div className="nbw-popover-head"><h2>Thông báo</h2><span className="nbw-count-pill">{context.countStatus === 'success' ? `${context.unreadCount} chưa đọc` : context.countStatus === 'loading' ? 'Đang tải' : 'Chưa đồng bộ'}</span></div>
    <div className="nbw-popover-tools"><Tabs value={tab} onChange={setTab} /><ReadAllButton onClick={readAll} busy={readAllBusy} /></div>
    {context.countError && <div className="nbw-inline-error" role="alert">Không tải được số chưa đọc. <button type="button" onClick={context.refresh}>Thử lại</button></div>}
    {context.streamStatus === 'reconnecting' && <div className="nbw-stream-note">Đang kết nối lại thời gian thực.</div>}
    {actionError && <div className="nbw-inline-error" role="alert">{actionError}</div>}
    <div className="nbw-popover-content"><Feed tab={tab} pageNumber={0} pageSize={8} onSelect={selectItem} busyId={busyId} /></div>
    <button type="button" className="nbw-history-link" onClick={onHistory}>Xem thông báo trước đó <ArrowIcon /></button>
  </section>
}

function BellSession() {
  const context = useNotificationContext()
  const [open, setOpen] = useState(false)
  const [popoverMounted, setPopoverMounted] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyTab, setHistoryTab] = useState<Tab>('all')
  const [historyFontFamily, setHistoryFontFamily] = useState<string>()
  const rootRef = useRef<HTMLDivElement>(null)
  const bellRef = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function changeOpen(value: boolean) {
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = null
    if (value) setPopoverMounted(true)
    setOpen(value)
    if (!value) closeTimer.current = setTimeout(() => setPopoverMounted(false), 170)
  }

  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current) }, [])

  useEffect(() => {
    if (!open) return
    const onMouseDown = (event: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(event.target as Node)) changeOpen(false) }
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') { changeOpen(false); bellRef.current?.focus() } }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('mousedown', onMouseDown); document.removeEventListener('keydown', onKeyDown) }
  }, [open])

  const closeHistory = useCallback(() => { setHistoryOpen(false); bellRef.current?.focus() }, [])

  return <>
    <div className="nbw-root" data-theme={context.theme}>
      <div className="nbw-anchor" ref={rootRef}>
        <button ref={bellRef} type="button" className="nbw-bell" aria-label={`Thông báo${context.countStatus === 'success' ? `, ${context.unreadCount} chưa đọc` : ''}`} aria-expanded={open} aria-haspopup="dialog" onClick={() => changeOpen(!open)} disabled={!context.recipientId}>
          <span className="nbw-bell-glyph"><BellIcon /></span>
          {context.countStatus === 'loading' && <span className="nbw-badge-skeleton nbw-shimmer" aria-hidden="true" />}
          {context.countStatus === 'success' && context.unreadCount > 0 && <span key={context.unreadCount} className="nbw-badge">{context.unreadCount > 99 ? '99+' : context.unreadCount}</span>}
          {context.countStatus === 'error' && <span className="nbw-badge-error" aria-hidden="true" />}
        </button>
        {popoverMounted && <Popover open={open} onHistory={() => { setHistoryFontFamily(bellRef.current ? getComputedStyle(bellRef.current).fontFamily : undefined); changeOpen(false); setHistoryTab('all'); setHistoryOpen(true) }} />}
      </div>
    </div>
    {historyOpen && <HistoryDialog onClose={closeHistory} tab={historyTab} onTabChange={setHistoryTab} fontFamily={historyFontFamily} />}
  </>
}

export function NotificationBell() {
  const { apiBaseUrl, recipientId } = useNotificationContext()
  return <BellSession key={`${apiBaseUrl}\u0000${recipientId}`} />
}
