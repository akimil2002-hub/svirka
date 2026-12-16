import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SongView } from '../components/SongView'
import { TopBar } from '../components/TopBar'
import { cachedSongs, loadSongs, useGig } from '../lib/gig'
import { supabase, type Song } from '../lib/supabase'
import { useWakeLock } from '../lib/wakeLock'

const NAME_KEY = 'svirka.name'

export function Member() {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const [name, setName] = useState(localStorage.getItem(NAME_KEY) || '')
  const [joined, setJoined] = useState(!!localStorage.getItem(NAME_KEY))
  const [gigId, setGigId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [songs, setSongs] = useState<Song[]>(cachedSongs())
  const { gig, connected } = useGig(gigId)
  useWakeLock(joined)

  useEffect(() => {
    if (!joined) return
    let stop = false
    const find = async () => {
      const { data, error } = await supabase
        .from('gigs')
        .select('id')
        .eq('code', code)
        .is('ended_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
      if (stop) return
      if (error) setError('Nema veze. Pokušavam ponovo...')
      else if (!data?.length) setError(`Nema aktivne svirke s kodom ${code}.`)
      else {
        setError('')
        setGigId(data[0].id)
        return
      }
      setTimeout(find, 3000)
    }
    find()
    loadSongs().then((s) => !stop && setSongs(s))
    return () => {
      stop = true
    }
  }, [joined, code])

  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs])
  // ako stigne pjesma koju nemamo, osvježi listu
  useEffect(() => {
    const ids = [gig?.current_song_id, gig?.next_song_id].filter(Boolean) as string[]
    if (ids.some((id) => !byId.has(id))) loadSongs().then(setSongs)
  }, [gig, byId])

  if (!joined) {
    return (
      <main className="page center">
        <h1 className="big-title">Svirka {code}</h1>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            localStorage.setItem(NAME_KEY, name.trim())
            setJoined(true)
          }}
        >
          <label className="label">Tvoje ime</label>
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="npr. Marko" />
          <button className="btn primary" disabled={!name.trim()}>Uđi</button>
        </form>
      </main>
    )
  }

  const current = gig?.current_song_id ? byId.get(gig.current_song_id) : undefined
  const next = gig?.next_song_id ? byId.get(gig.next_song_id) : undefined

  return (
    <main className="page song-page">
      <TopBar
        connected={connected}
        next={next?.title ?? null}
        right={<button className="icon-btn" onClick={() => nav('/')}>Izađi</button>}
      />
      {error && <div className="notice">{error}</div>}
      {current ? (
        <SongView song={current} />
      ) : (
        <div className="waiting">
          <p>Čekamo vođu da pusti pjesmu</p>
          {next && <p className="muted">Sljedeća: {next.title}</p>}
        </div>
      )}
    </main>
  )
}
