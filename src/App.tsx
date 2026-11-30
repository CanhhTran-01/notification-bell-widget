import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { getNotificationTarget, NotificationBell, NotificationProvider } from './lib'
import type { NotificationItem, NotificationTheme } from './lib'
import './demo.css'

function SunIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.7" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
}

function MoonIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.3 15.7A8.5 8.5 0 0 1 8.3 3.7a8.5 8.5 0 1 0 12 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
}

function App() {
  const [draftBaseUrl, setDraftBaseUrl] = useState('/api/v1')
  const [draftRecipient, setDraftRecipient] = useState('demo-user')
  const [baseUrl, setBaseUrl] = useState('/api/v1')
  const [recipient, setRecipient] = useState('demo-user')
  const [theme, setTheme] = useState<NotificationTheme>('light')
  const [lastNotification, setLastNotification] = useState<NotificationItem | null>(null)
  const [previewRoute, setPreviewRoute] = useState<string | null>(null)

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#11161e' : '#e6eaf0')
  }, [theme])

  function handleNotificationClick(notification: NotificationItem) {
    setLastNotification(notification)
    const target = getNotificationTarget(notification)
    setPreviewRoute(target?.type === 'COURSE'
      ? `/courses/${encodeURIComponent(target.entityId)}` : null)
  }

  function applySettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBaseUrl(draftBaseUrl.trim() || '/api/v1')
    setRecipient(draftRecipient.trim())
    setLastNotification(null)
    setPreviewRoute(null)
  }

  return <NotificationProvider apiBaseUrl={baseUrl} recipientId={recipient} theme={theme} onNotificationClick={handleNotificationClick}>
    <div className="demo-shell" data-theme={theme}>
      <header className="demo-header">
        <div className="demo-header-inner">
          <div className="demo-brand"><span className="demo-brand-icon" aria-hidden="true">N</span><span>Notification widget</span><span className="demo-badge">Demo</span></div>
          <div className="demo-header-actions"><span className="demo-bell-hint">Mở thông báo</span><NotificationBell /></div>
        </div>
      </header>

      <main className="demo-main">
        <div className="demo-intro">
          <h1>Thử chuông thông báo</h1>
          <p>Nhấn biểu tượng chuông ở góc trên bên phải để kiểm tra danh sách, lịch sử, trạng thái đọc và cập nhật thời gian thực.</p>
        </div>

        <div className="demo-panels">
          <section className="demo-panel" aria-labelledby="demo-settings-title">
            <div className="demo-panel-heading"><h2 id="demo-settings-title">Kết nối</h2><p>Thay thông tin để thử với người dùng hoặc API khác.</p></div>
            <form onSubmit={applySettings}>
              <label htmlFor="api-base">API base URL</label>
              <input id="api-base" value={draftBaseUrl} onChange={(event) => setDraftBaseUrl(event.target.value)} placeholder="/api/v1" spellCheck={false} />
              <label htmlFor="recipient">Recipient ID</label>
              <input id="recipient" value={draftRecipient} onChange={(event) => setDraftRecipient(event.target.value)} placeholder="demo-user" spellCheck={false} />
              <fieldset className="demo-theme-field"><legend>Giao diện trang thử</legend><div className="demo-theme-switch">
                <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><SunIcon /> Sáng</button>
                <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><MoonIcon /> Tối</button>
              </div></fieldset>
              <button className="demo-apply" type="submit">Áp dụng kết nối</button>
            </form>
          </section>

          <section className="demo-panel" aria-labelledby="demo-action-title">
            <div className="demo-panel-heading"><h2 id="demo-action-title">Callback từ widget</h2><p>Chọn thông báo để xem dữ liệu gửi tới ứng dụng chủ sau khi đánh dấu đã đọc.</p></div>
            {lastNotification ? <div className="demo-action-result"><pre>{JSON.stringify(lastNotification, null, 2)}</pre><p>{previewRoute ? <>Route mẫu: <strong>{previewRoute}</strong></> : 'Demo chưa ánh xạ đích của thông báo này.'}</p></div> : <div className="demo-action-empty">Chưa có thông báo nào được chọn.</div>}
            <p className="demo-panel-note">Demo ánh xạ <code>action.type=COURSE</code> và <code>entityId</code> sang <code>/courses/:entityId</code>. Project nhúng dùng router của mình để điều hướng; demo chỉ hiển thị route dự kiến.</p>
          </section>
        </div>
        <p className="demo-help">Chưa có backend? Chạy <code>npm run mock:api</code> và <code>npm run dev:mock</code> ở hai terminal để thử với dữ liệu mẫu.</p>
      </main>
    </div>
  </NotificationProvider>
}

export default App
