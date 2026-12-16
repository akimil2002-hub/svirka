import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SongView } from '../components/SongView'
import { TopBar } from '../components/TopBar'
import { useGig } from '../lib/gig'
import { useSongs } from '../lib/songs'
import { supabase } from '../lib/supabase'
import { fold } from '../lib/text'
import { useWakeLock } from '../lib/wakeLock'

const NAME_KEY = 'svirka.name'

// Ručno otvorena pjesma. Važi dok vođa ne pusti novu pjesmu.
type Manual = { songId: string; leaderSong: string | null }

export function Member() {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const codeKey = `svirka.code.${code}`
  const [name, setName] = useState(localStorage.getItem(NAME_KEY) || '')
  const [joined, setJoined] = useState(!!localStorage.getItem(NAME_KEY))
  const [gigId, setGigId] = useState<string | null>(() => localStorage.getItem(codeKey))
  const [error, setError] = useState('')
  const songs = useSongs()
  const { gig, connected } = useGig(gigId)
  const [manual, setManual] = useState<Manual | null>(null)
  const [all, setAll] = useState(false)
  const [q, setQ] = useState('')
  useWakeLock(joined)

  useEffect(() => {
    if (!joined) return
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const find = async () => {
      try {
        const { data, error } = await supabase
          .from('gigs')
          .select('id')
          .eq('code', code)
          .is('ended_at', null)
          .order('started_at', { ascending: false })
          .limit(1)
        if (stop) return
        if (error) throw error
        if (data?.length) {
          setError('')
          localStorage.setItem(codeKey, data[0].id)
          setGigId(data[0].id)
          return
        }
        setError(`Nema aktivne svirke s kodom ${code}.`)
      } catch {
        if (stop) return
        // bez veze: ako smo već bili u ovoj svirci, nastavi s onim što je na telefonu
        if (!localStorage.getItem(codeKey)) setError('Nema veze. Pokušavam ponovo...')
      }
      timer = setTimeout(find, 3000)
    }
    find()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [joined, code, codeKey])

  // kad vođa pusti novu pjesmu, ručni izbor prestaje i telefon prati vođu
  const leaderSong = gig?.current_song_id ?? null
  const manualActive = manual && manual.leaderSong === leaderSong ? manual : null

  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs])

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

  const leaderCurrent = leaderSong ? byId.get(leaderSong) : undefined
  const current = manualActive ? byId.get(manualActive.songId) : leaderCurrent
  const next = gig?.next_song_id ? byId.get(gig.next_song_id) : undefined
  const shown = q.trim() ? songs.filter((s) => fold(s.title).includes(fold(q.trim()))) : songs

  return (
    <main className="page song-page">
      <TopBar
        connected={connected}
        next={next?.title ?? null}
        right={
          <>
            <button className="icon-btn" onClick={() => setAll(true)}>Sve pjesme</button>
            <button className="icon-btn" onClick={() => nav('/')}>Izađi</button>
          </>
        }
      />
      {error && <div className="notice">{error}</div>}
      {manualActive && (
        <div className="manual-bar">
          <span>Ručno otvoreno</span>
          <button className="btn small-btn" onClick={() => setManual(null)}>
            Prati vođu{leaderCurrent ? `: ${leaderCurrent.title}` : ''}
          </button>
        </div>
      )}
      {current ? (
        <SongView song={current} />
      ) : (
        <div className="waiting">
          <p>Čekamo vođu da pusti pjesmu</p>
          {next && <p className="muted">Sljedeća: {next.title}</p>}
        </div>
      )}

      {all && (
        <div className="sheet-backdrop" onClick={() => setAll(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>Sve pjesme</h2>
              <button className="icon-btn" onClick={() => setAll(false)}>Zatvori</button>
            </div>
            <input className="input" type="search" placeholder="Traži pjesmu" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="list">
              {shown.map((s) => (
                <li key={s.id}>
                  <button
                    className={s.id === current?.id ? 'row selected' : 'row'}
                    onClick={() => {
                      setManual(s.id === leaderSong ? null : { songId: s.id, leaderSong })
                      setAll(false)
                      setQ('')
                      window.scrollTo(0, 0)
                    }}
                  >
                    <span>{s.title}</span>
                    <span className="muted">{s.key}</span>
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
