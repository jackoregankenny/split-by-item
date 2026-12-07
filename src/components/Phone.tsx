import type { ReactNode } from 'react'

function StatusBar() {
  return (
    <div className="statusbar" aria-hidden="true">
      <span className="statusbar-time">9:41</span>
      <span className="statusbar-icons">
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M1.5 4.2a9.5 9.5 0 0 1 13 0M4 6.9a6 6 0 0 1 8 0" />
          <circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" />
        </svg>
        <svg width="26" height="12" viewBox="0 0 26 12" fill="none">
          <rect x="0.6" y="0.6" width="21.8" height="10.8" rx="3.2" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
          <rect x="2.2" y="2.2" width="16" height="7.6" rx="1.8" fill="currentColor" />
          <path d="M24 4v4c.9-.3 1.4-1.1 1.4-2s-.5-1.7-1.4-2z" fill="currentColor" fillOpacity="0.45" />
        </svg>
      </span>
    </div>
  )
}

/** The device frame. On a real phone it gets out of the way and the app fills the screen. */
export function Phone({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className="phone">
      <div className={`phone-screen${dark ? ' dark' : ''}`}>
        <div className="phone-island" aria-hidden="true" />
        <StatusBar />
        {children}
      </div>
    </div>
  )
}
