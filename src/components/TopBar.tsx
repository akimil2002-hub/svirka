import type { ReactNode } from 'react'

export function TopBar({ connected, next, right }: { connected: boolean; next?: string | null; right?: ReactNode }) {
  return (
    <div className="topbar">
      <div className="topbar-row">
        <span className={connected ? 'status on' : 'status off'}>
          <span className="dot" />
          {connected ? 'Povezan' : 'Nema veze'}
        </span>
        <span className="spacer" />
        {right}
      </div>
      {next !== undefined && (
        <div className={next ? 'next-bar' : 'next-bar empty'}>
          <span className="next-label">Sljedeća</span>
          <span className="next-name">{next ?? '—'}</span>
        </div>
      )}
    </div>
  )
}
