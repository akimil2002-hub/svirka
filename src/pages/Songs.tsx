import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSongs } from '../lib/songs'
import { fold } from '../lib/text'

export function Songs() {
  const nav = useNavigate()
  const songs = useSongs()
  const [q, setQ] = useState('')
  const shown = useMemo(() => {
    const f = fold(q.trim())
    return f ? songs.filter((s) => fold(`${s.title} ${s.artist ?? ''}`).includes(f)) : songs
  }, [songs, q])

  return (
    <main className="page">
      <div className="navbar">
        <button className="icon-btn" onClick={() => nav('/vodja')}>‹ Svirka</button>
        <h1>Pjesme</h1>
        <button className="icon-btn" onClick={() => nav('/vodja/pjesme/nova')}>+ Dodaj</button>
      </div>
      <input className="input search" type="search" placeholder="Traži pjesmu" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="muted small count">{shown.length} od {songs.length}</div>
      <ul className="list">
        {shown.map((s) => (
          <li key={s.id}>
            <button className="row" onClick={() => nav(`/vodja/pjesme/${s.id}`)}>
              <span className="row-main">
                <span>{s.title}</span>
                {!s.chordpro.trim() && <span className="tag">bez teksta</span>}
              </span>
              <span className="muted">{s.key}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
