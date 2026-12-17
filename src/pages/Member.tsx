import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SongView } from '../components/SongView'
import { TopBar } from '../components/TopBar'
import { deviceKey, useGig } from '../lib/gig'
import { loadSuggestions, type Suggestion } from '../lib/suggestions'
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
  const me = useMemo(() => (joined && name.trim() ? { key: deviceKey(), name: name.trim(), role: 'member' as const } : undefined), [joined, name])
  const [lyricsOnly, setLyricsOnly] = useState(localStorage.getItem('svirka.lyricsOnly') === '1')
  const [suggest, setSuggest] = useState(false)
  const [mine, setMine] = useState<Suggestion[]>([])
  const [sentMsg, setSentMsg] = useState('')
  const { gig, connected, send } = useGig(gigId, me, (event, p) => {
    if (event === 'answer') setMine((m) => m.map((x) => (x.id === p.id ? { ...x, status: p.status as Suggestion['status'] } : x)))
  })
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

  // moji prijedlozi: osvježi kad se veza vrati
  useEffect(() => {
    if (!gigId || !connected || !me) return
    loadSuggestions(gigId).then((all) => {
      if (all) setMine(all.filter((x) => x.name === me.name).slice(-3))
    })
  }, [gigId, connected, me])

  async function propose(songId: string) {
    if (!gigId || !me) return
    setSuggest(false)
    setQ('')
    const { data, error } = await supabase
      .from('suggestions')
      .insert({ gig_id: gigId, song_id: songId, name: me.name })
      .select('*')
      .single()
    if (error || !data) {
      setSentMsg('Prijedlog nije poslan. Treba internet.')
      return
    }
    setSentMsg('')
    setMine((m) => [...m, data as Suggestion].slice(-3))
    send('suggest', { id: data.id })
  }

  function toggleLyrics() {
    const v = !lyricsOnly
    setLyricsOnly(v)
    localStorage.setItem('svirka.lyricsOnly', v ? '1' : '0')
  }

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
    <main className="page song-page member-page">
      <TopBar
        connected={connected}
        next={next?.title ?? null}
        right={<button className="icon-btn" onClick={() => nav('/')}>Izađi</button>}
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
      {sentMsg && <div className="notice">{sentMsg}</div>}
      {mine.length > 0 && (
        <div className="my-sugg">
          {mine.map((x) => (
            <div key={x.id}>
              Predložio si: <b>{byId.get(x.song_id)?.title ?? '?'}</b>{' '}
              {x.status === 'accepted' ? <span className="ok">✓ prihvaćeno</span> : x.status === 'rejected' ? <span className="no">✕ odbijeno</span> : <span className="wait">čeka vođu</span>}
            </div>
          ))}
        </div>
      )}
      {current ? (
        <SongView song={current} lyricsOnly={lyricsOnly} />
      ) : (
        <div className="waiting">
          <p>Čekamo vođu da pusti pjesmu</p>
          {next && <p className="muted">Sljedeća: {next.title}</p>}
        </div>
      )}

      <div className="member-dock">
        <button className={lyricsOnly ? 'on' : ''} onClick={toggleLyrics}>{lyricsOnly ? 'Samo tekst' : 'Akordi'}</button>
        <button onClick={() => setSuggest(true)} disabled={!gigId}>Predloži</button>
        <button onClick={() => setAll(true)}>Sve pjesme</button>
      </div>

      {suggest && (
        <div className="sheet-backdrop" onClick={() => setSuggest(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>Predloži vođi</h2>
              <button className="icon-btn" onClick={() => setSuggest(false)}>Zatvori</button>
            </div>
            <input className="input" type="search" placeholder="Traži pjesmu" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="list">
              {shown.map((s) => (
                <li key={s.id}>
                  <button className="row" onClick={() => propose(s.id)}>
                    <span>{s.title}</span>
                    <span className="muted">{s.key}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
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
