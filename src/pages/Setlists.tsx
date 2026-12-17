import { useNavigate } from 'react-router-dom'
import { useSetlists } from '../lib/setlists'

export function Setlists() {
  const nav = useNavigate()
  const lists = useSetlists()
  return (
    <main className="page">
      <div className="navbar">
        <button className="icon-btn" onClick={() => nav('/vodja')}>‹ Svirka</button>
        <h1>Set liste</h1>
        <button className="icon-btn" onClick={() => nav('/vodja/liste/nova')}>+ Nova</button>
      </div>
      {!lists.length && <p className="muted">Još nema set lista.</p>}
      <ul className="list">
        {lists.map((l) => (
          <li key={l.id}>
            <button className="row" onClick={() => nav(`/vodja/liste/${l.id}`)}>
              <span>{l.name}</span>
              <span className="muted">{l.song_ids.length} pjesama</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
