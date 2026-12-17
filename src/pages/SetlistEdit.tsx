import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { cachedSetlists, syncSetlists, useSetlists } from '../lib/setlists'
import { useSongs } from '../lib/songs'
import { supabase, type Setlist } from '../lib/supabase'
import { fold } from '../lib/text'

export function SetlistEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'nova'
  const lists = useSetlists()
  const start = isNew ? undefined : lists.find((l) => l.id === id)
  if (!isNew && !start) return <main className="page center muted">Učitavam...</main>
  return <Editor key={id} id={id} isNew={isNew} start={start} />
}

function Editor({ id, isNew, start }: { id?: string; isNew: boolean; start?: Setlist }) {
  const nav = useNavigate()
  const songs = useSongs()
  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs])
  const [name, setName] = useState(start?.name ?? '')
  const [ids, setIds] = useState<string[]>(start?.song_ids ?? [])
  const [dirty, setDirty] = useState(false)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  const [dragging, setDragging] = useState<number | null>(null)

  const change = (next: string[]) => {
    setIds(next)
    setDirty(true)
  }
  const move = (from: number, to: number) => {
    if (to < 0 || to >= ids.length || from === to) return
    const next = [...ids]
    const [x] = next.splice(from, 1)
    next.splice(to, 0, x)
    change(next)
  }

  // prevlačenje za ručicu ≡ (radi i prstom)
  function onDragMove(e: React.PointerEvent) {
    if (dragging === null || !listRef.current) return
    const rows = [...listRef.current.querySelectorAll<HTMLElement>('li')]
    const to = rows.findIndex((r) => {
      const b = r.getBoundingClientRect()
      return e.clientY >= b.top && e.clientY < b.bottom
    })
    if (to >= 0 && to !== dragging) {
      move(dragging, to)
      setDragging(to)
    }
  }

  async function save() {
    setBusy(true)
    setError('')
    const row = { name: name.trim(), song_ids: ids }
    const res = isNew
      ? await supabase.from('setlists').insert({ ...row, position: cachedSetlists().length }).select('id').single()
      : await supabase.from('setlists').update(row).eq('id', id).select('id').single()
    setBusy(false)
    if (res.error) {
      setError('Nije sačuvano. Provjeri internet i probaj ponovo.')
      return
    }
    await syncSetlists()
    nav('/vodja/liste')
  }

  async function remove() {
    if (!window.confirm(`Sigurno obrisati set listu "${name}"? Pjesme ostaju u biblioteci.`)) return
    setBusy(true)
    const { error } = await supabase.from('setlists').delete().eq('id', id)
    setBusy(false)
    if (error) {
      setError('Nije obrisano. Provjeri internet.')
      return
    }
    await syncSetlists()
    nav('/vodja/liste')
  }

  const inList = new Set(ids)
  const found = songs.filter((s) => !q.trim() || fold(s.title).includes(fold(q.trim())))

  return (
    <main className="page edit-page">
      <div className="navbar">
        <button className="icon-btn" onClick={() => (!dirty || window.confirm('Izaći bez čuvanja?')) && nav('/vodja/liste')}>‹ Liste</button>
        <h1>{isNew ? 'Nova lista' : 'Set lista'}</h1>
        <button className="icon-btn strong" disabled={busy || !name.trim()} onClick={save}>Sačuvaj</button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card stack">
        <label className="label">Naziv</label>
        <input className="input" value={name} placeholder="npr. Svadba subota" onChange={(e) => { setName(e.target.value); setDirty(true) }} />
      </div>

      <button className="btn primary" onClick={() => setAdding(true)}>+ Dodaj pjesme</button>
      <div className="muted small count">{ids.length} pjesama · prevuci ≡ za redoslijed</div>

      <ul className="list setlist" ref={listRef} onPointerMove={onDragMove} onPointerUp={() => setDragging(null)} onPointerCancel={() => setDragging(null)}>
        {ids.map((sid, i) => (
          <li key={sid} className={dragging === i ? 'dragging' : ''}>
            <div className="row sl-row">
              <span className="handle" onPointerDown={(e) => { e.preventDefault(); setDragging(i) }}>≡</span>
              <span className="sl-num">{i + 1}.</span>
              <span className="sl-title">{byId.get(sid)?.title ?? '(obrisana pjesma)'}</span>
              <button className="mini" aria-label="Gore" disabled={i === 0} onClick={() => move(i, i - 1)}>▲</button>
              <button className="mini" aria-label="Dolje" disabled={i === ids.length - 1} onClick={() => move(i, i + 1)}>▼</button>
              <button className="mini del" aria-label="Izbaci" onClick={() => change(ids.filter((x) => x !== sid))}>✕</button>
            </div>
          </li>
        ))}
      </ul>

      {!isNew && <button className="btn danger" disabled={busy} onClick={remove}>Obriši set listu</button>}

      {adding && (
        <div className="sheet-backdrop" onClick={() => setAdding(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>Dodaj pjesme</h2>
              <button className="icon-btn strong" onClick={() => setAdding(false)}>Gotovo</button>
            </div>
            <input className="input" type="search" placeholder="Traži pjesmu" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="list">
              {found.map((s) => (
                <li key={s.id}>
                  <button
                    className={inList.has(s.id) ? 'row selected' : 'row'}
                    onClick={() => change(inList.has(s.id) ? ids.filter((x) => x !== s.id) : [...ids, s.id])}
                  >
                    <span>{s.title}</span>
                    <span className="muted">{inList.has(s.id) ? '✓ na listi' : '+'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </main>
  )
}
