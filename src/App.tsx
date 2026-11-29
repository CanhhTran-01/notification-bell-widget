import { useState } from 'react'
import type { FormEvent } from 'react'
import { NotificationBell, NotificationProvider } from './lib'
import type { NotificationAction, NotificationTheme } from './lib'
import './demo.css'

function ArrowIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function App() {
  const [draftBaseUrl, setDraftBaseUrl] = useState('/api/v1')
  const [draftRecipient, setDraftRecipient] = useState('demo-user')
  const [baseUrl, setBaseUrl] = useState('/api/v1')
  const [recipient, setRecipient] = useState('demo-user')
  const [theme, setTheme] = useState<NotificationTheme>('light')
  const [lastAction, setLastAction] = useState<NotificationAction | null>(null)
  const [previewRoute, setPreviewRoute] = useState<string | null>(null)

  function handleNavigate(action: NotificationAction) {
    setLastAction(action)
    const courseId = action.params?.courseId
    setPreviewRoute(action.type === 'OPEN_COURSE' && typeof courseId === 'string' && courseId
      ? `/courses/${encodeURIComponent(courseId)}` : null)
  }

  function applySettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBaseUrl(draftBaseUrl.trim() || '/api/v1')
    setRecipient(draftRecipient.trim())
    setLastAction(null)
    setPreviewRoute(null)
  }

  return <NotificationProvider apiBaseUrl={baseUrl} recipientId={recipient} theme={theme} onNavigate={handleNavigate}>
    <div className="demo-shell">
      <header className="demo-topbar">
        <div className="demo-brand"><span className="demo-brand-mark"><span /></span><strong>pulse<span>.</span></strong><i /><small>WIDGET PLAYGROUND</small></div>
        <div className="demo-topbar-actions"><span className="demo-environment"><span /> DEMO ENVIRONMENT</span><NotificationBell /><span className="demo-avatar" aria-label="Người dùng demo">DU</span></div>
      </header>

      <main className="demo-main">
        <div className="demo-breadcrumb"><span>Workspace</span><span>/</span><strong>Notification widget</strong></div>
        <section className="demo-hero">
          <div className="demo-hero-copy">
            <div className="demo-eyebrow"><span /> REACT COMPONENT LIBRARY <b>v0.1.0</b></div>
            <h1>Mọi thông báo.<br /><em>Một nơi để theo dõi.</em></h1>
            <p>Chuông thông báo có thể nhúng vào bất kỳ ứng dụng React nào. Kết nối Notification Service, theo dõi sự kiện theo thời gian thực và để ứng dụng của bạn quyết định bước tiếp theo.</p>
            <a className="demo-primary-link" href="#demo-settings">Thiết lập kết nối <ArrowIcon /></a>
          </div>
          <div className="demo-hero-art" aria-hidden="true"><div className="demo-orbit demo-orbit-one" /><div className="demo-orbit demo-orbit-two" /><div className="demo-orbit demo-orbit-three" /><div className="demo-glow" /><div className="demo-art-bell"><svg viewBox="0 0 64 64" fill="none"><path d="M32 8a4 4 0 0 1 4 4v2.3c8.8 1.8 15 9.4 15 18.7v7.2c0 2.1.8 4.2 2.3 5.7L56 49H8l2.7-3.1a8.7 8.7 0 0 0 2.3-5.7V33c0-9.3 6.2-16.9 15-18.7V12a4 4 0 0 1 4-4Z" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" /><path d="M26 54a6 6 0 0 0 12 0" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg></div><div className="demo-art-badge">3</div><span className="demo-art-spark demo-art-spark-one" /><span className="demo-art-spark demo-art-spark-two" /></div>
        </section>

        <div className="demo-section-heading"><span>01 / TRẢI NGHIỆM</span><span>Được thiết kế cho luồng công việc thực tế</span></div>
        <section className="demo-feature-grid" aria-label="Tính năng widget">
          <article className="demo-feature"><span className="demo-feature-icon demo-icon-purple">◉</span><span className="demo-feature-number">01</span><h2>Không bỏ lỡ điều gì</h2><p>Badge và danh sách đồng bộ với API. SSE báo có thông báo mới; widget tự lấy lại dữ liệu sau khi kết nối lại.</p></article>
          <article className="demo-feature"><span className="demo-feature-icon demo-icon-orange">▤</span><span className="demo-feature-number">02</span><h2>Lịch sử trong tầm tay</h2><p>Khung xem nhanh 8 mục và popup phân trang cho toàn bộ lịch sử, có bộ lọc chưa đọc.</p></article>
          <article className="demo-feature"><span className="demo-feature-icon demo-icon-green">↗</span><span className="demo-feature-number">03</span><h2>Ứng dụng tự quyết định</h2><p>Widget chuyển <code>payload.action</code> cho callback. Ứng dụng chủ chọn route hoặc modal phù hợp.</p></article>
        </section>

        <section id="demo-settings" className="demo-workspace">
          <div className="demo-workspace-heading"><div><span>02 / LIVE PLAYGROUND</span><h2>Thử widget ngay tại đây</h2></div><p>Nhấn biểu tượng chuông ở góc trên bên phải để mở danh sách. Demo kết nối tới backend qua proxy <code>/api</code>.</p></div>
          <div className="demo-workspace-grid">
            <div className="demo-card">
              <div className="demo-card-heading"><span className="demo-card-symbol">⌘</span><div><h3>Cấu hình kết nối</h3><p>Thông tin do ứng dụng chủ cung cấp</p></div></div>
              <form onSubmit={applySettings}>
                <label htmlFor="api-base">API base URL</label><input id="api-base" value={draftBaseUrl} onChange={(event) => setDraftBaseUrl(event.target.value)} placeholder="/api/v1" spellCheck={false} /><span className="demo-field-hint">Prefix chung; widget tự nối <code>/users/notifications</code>.</span>
                <label htmlFor="recipient">Recipient ID</label><input id="recipient" value={draftRecipient} onChange={(event) => setDraftRecipient(event.target.value)} placeholder="demo-user" spellCheck={false} /><span className="demo-field-hint">Đổi người dùng sẽ đóng stream cũ và tải dữ liệu mới.</span>
                <div className="demo-config-bottom"><div className="demo-theme-control" aria-label="Giao diện widget"><button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')} aria-pressed={theme === 'light'}>☀ Sáng</button><button type="button" className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'}>☾ Tối</button></div><button className="demo-save-button" type="submit">Áp dụng <ArrowIcon /></button></div>
              </form>
            </div>
            <div className="demo-card demo-output-card">
              <div className="demo-card-heading"><span className="demo-card-symbol demo-card-symbol-dark">↗</span><div><h3>Điều hướng từ host</h3><p>Callback chạy trong ứng dụng demo</p></div></div>
              <div className="demo-code-panel"><div className="demo-code-top"><span><i /><i /><i /></span><span>onNavigate(action)</span></div><div className="demo-code-body">
                {lastAction ? <><span className="demo-code-label">ACTION ĐÃ NHẬN</span><pre>{JSON.stringify(lastAction, null, 2)}</pre><span className="demo-code-label">KẾT QUẢ TRONG DEMO</span><p>{previewRoute ? <>Mở route <strong>{previewRoute}</strong></> : 'Host chưa ánh xạ action này. Thông báo vẫn được đánh dấu đã đọc.'}</p></> : <><span className="demo-code-label">ĐANG CHỜ ACTION</span><p>Chọn một thông báo có <code>payload.action</code> để xem dữ liệu widget gửi cho ứng dụng chủ.</p><div className="demo-code-caret" /></>}
              </div></div>
              <p className="demo-output-note">Demo ánh xạ <code>OPEN_COURSE</code> sang <code>/courses/:courseId</code>. Các action khác do từng ứng dụng chủ xử lý.</p>
            </div>
          </div>
        </section>
      </main>
      <footer className="demo-footer"><span>pulse. / notification bell widget</span><span>React library · Demo environment</span></footer>
    </div>
  </NotificationProvider>
}

export default App
