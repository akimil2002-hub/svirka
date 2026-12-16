import type { ReactNode } from 'react'

export function TopBar({ connected, next, right }: { connected: boolean; next?: string | null; right?: ReactNode }) {
  return (
    <div className="topbar">
      <span className={connected ? 'status on' : 'status off'}>
        <span className="dot" />
        {connected ? 'Povezan' : 'Nema veze'}
      </span>
      <span className="next">{next ? <>Sljedeća: <b>{next}</b></> : null}</span>
      {right}
    </div>
  )
}
