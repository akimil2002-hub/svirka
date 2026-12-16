import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import type { Session } from '@supabase/supabase-js'
import { SongView } from '../components/SongView'
import { TopBar } from '../components/TopBar'
import { newCode, useGig } from '../lib/gig'
import { syncSongs, useSongs } from '../lib/songs'
import { supabase, type Gig } from '../lib/supabase'
import { useWakeLock } from '../lib/wakeLock'
import { fold } from '../lib/text'

export function Leader() {
  return <LeaderOnly render={(id) => <LeaderGig userId={id} />} />
}

// Prikaže stranicu samo prijavljenom vođi, inače prijavu
export function LeaderOnly({ render }: { render: (userId: string) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <main className="page center muted">Učitavam...</main>
  if (!session) return <Login />
  return <>{render(session.user.id)}</>
}

function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <main className="page center">
      <h1 className="big-title">Vođa</h1>
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError('')
          const { error } = await supabase.auth.signInWithPassword({ email, password })
          setBusy(false)
          if (error) setError('Pogrešan email ili lozinka.')
        }}
      >
        <label className="label">Email</label>
        <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="label">Lozinka</label>
        <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <div className="error">{error}</div>}
        <button className="btn primary" disabled={busy || !email || !password}>Prijavi se</button>
      </form>
      <button className="btn plain" onClick={() => nav('/')}>Nazad</button>
    </main>
  )
}

const LEADER_GIG = 'svirka.leaderGig'

function LeaderGig({ userId }: { userId: string }) {
  const nav = useNavigate()
  const [gigId, setGigIdState] = useState<string | null>(() => localStorage.getItem(LEADER_GIG))
  const [checked, setChecked] = useState(!!localStorage.getItem(LEADER_GIG))
  const songs = useSongs()
  const [picker, setPicker] = useState(false)
  const [pickQ, setPickQ] = useState('')
  const [share, setShare] = useState(false)
  const [error, setError] = useState('')
  const { gig, setGig, broadcast, connected } = useGig(gigId)
  useWakeLock(!!gigId)

  function setGigId(id: string | null) {
    if (id) localStorage.setItem(LEADER_GIG, id)
    else localStorage.removeItem(LEADER_GIG)
    setGigIdState(id)
  }

  useEffect(() => {
    supabase
      .from('gigs')
      .select('id')
      .eq('leader_id', userId)
      .is('ended_at', null)
      .order('started_at', { ascending: false })
      .limit(1)
      .then(({ data, error }) => {
        if (!error) setGigId(data?.length ? data[0].id : null)
        setChecked(true)
      }, () => setChecked(true))
  }, [userId])

  // Izmjene koje još nisu stigle do servera (nema veze). Čuvaju se i na telefonu.
  const pendingKey = gigId ? `svirka.pending.${gigId}` : ''
  const [pending, setPendingState] = useState<Partial<Gig> | null>(() =>
    pendingKey ? JSON.parse(localStorage.getItem(pendingKey) || 'null') : null,
  )
  const pendingRef = useRef(pending)
  const sending = useRef(false)
  const setPending = useCallback(
    (p: Partial<Gig> | null) => {
      pendingRef.current = p
      setPendingState(p)
      if (!pendingKey) return
      if (p) localStorage.setItem(pendingKey, JSON.stringify(p))
      else localStorage.removeItem(pendingKey)
    },
    [pendingKey],
  )

  const flush = useCallback(async () => {
    const sent = pendingRef.current
    if (!sent || !gigId || sending.current) return
    sending.current = true
    try {
      const { data, error } = await supabase.from('gigs').update(sent).eq('id', gigId).select('*').single()
      if (!error && data) {
        if (pendingRef.current === sent) setPending(null)
        setGig(data as Gig)
        broadcast(data as Gig)
      }
    } catch {
      // nema veze, probaćemo opet
    } finally {
      sending.current = false
    }
  }, [gigId, setGig, broadcast, setPending])

  // čim se veza vrati, pošalji zaostalo; dok čeka, probaj svake 3 s
  useEffect(() => {
    if (!pending) return
    if (connected) flush()
    const t = setInterval(flush, 3000)
    return () => clearInterval(t)
  }, [pending, connected, flush])

  const view: Gig | null = gig ? { ...gig, ...(pending ?? {}) } : null
  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs])

  async function startGig() {
    setError('')
    const list = songs.length ? songs : await syncSongs()
    for (let i = 0; i < 5; i++) {
      const { data, error } = await supabase
        .from('gigs')
        .insert({ code: newCode(), next_song_id: list[0]?.id ?? null })
        .select('id')
        .single()
      if (data) {
        setGigId(data.id)
        return
      }
      if (error && error.code !== '23505') break // 23505 = kod zauzet, probaj drugi
    }
    setError('Ne mogu napraviti svirku. Provjeri internet.')
  }

  function update(patch: Partial<Gig>) {
    if (!gig) return
    setPending({ ...(pendingRef.current ?? {}), ...patch })
    flush()
  }

  function play() {
    if (!view?.next_song_id) return
    const idx = songs.findIndex((s) => s.id === view.next_song_id)
    const following = idx >= 0 ? songs[idx + 1]?.id ?? null : null
    update({ current_song_id: view.next_song_id, next_song_id: following })
  }

  async function endGig() {
    if (!gig || !confirmEnd()) return
    const { error } = await supabase.from('gigs').update({ ended_at: new Date().toISOString() }).eq('id', gig.id)
    if (error) {
      setError('Za završetak svirke treba internet.')
      return
    }
    setPending(null)
    setGigId(null)
    setShare(false)
  }

  if (!checked) return <main className="page center muted">Učitavam...</main>

  if (!gigId) {
    return (
      <main className="page center">
        <h1 className="big-title">Spremni?</h1>
        <button className="btn primary huge" onClick={startGig}>Počni svirku</button>
        <button className="btn secondary" onClick={() => nav('/vodja/pjesme')}>Pjesme</button>
        {error && <div className="error">{error}</div>}
        <button className="btn plain" onClick={() => supabase.auth.signOut().then(() => nav('/'))}>Odjavi se</button>
      </main>
    )
  }

  const current = view?.current_song_id ? byId.get(view.current_song_id) : undefined
  const next = view?.next_song_id ? byId.get(view.next_song_id) : undefined

  return (
    <main className="page song-page leader">
      <TopBar
        connected={connected}
        right={
          <>
            <button className="icon-btn" onClick={() => nav('/vodja/pjesme')}>Pjesme</button>
            <button className="icon-btn" onClick={() => setShare(true)}>Kod {gig?.code}</button>
          </>
        }
      />
      {pending && <div className="notice">Nije poslano, čekam vezu. Pošaljem čim se veza vrati.</div>}
      {error && <div className="notice">{error}</div>}
      {current ? <SongView song={current} /> : <div className="waiting"><p>Izaberi sljedeću i pritisni PUSTI</p></div>}

      <div className="dock">
        <button className="next-pick" onClick={() => setPicker(true)}>
          <span className="muted small">Sljedeća</span>
          <span className="next-title">{next?.title ?? 'Izaberi pjesmu'}</span>
        </button>
        <button className="btn play" disabled={!next} onClick={play}>PUSTI</button>
      </div>

      {picker && (
        <Sheet title="Sljedeća pjesma" onClose={() => setPicker(false)}>
          <input
            className="input"
            type="search"
            placeholder="Traži pjesmu"
            value={pickQ}
            onChange={(e) => setPickQ(e.target.value)}
          />
          <ul className="list">
            {songs.filter((s) => !pickQ.trim() || fold(s.title).includes(fold(pickQ.trim()))).map((s) => (
              <li key={s.id}>
                <button
                  className={s.id === view?.next_song_id ? 'row selected' : 'row'}
                  onClick={() => {
                    update({ next_song_id: s.id })
                    setPicker(false)
                    setPickQ('')
                  }}
                >
                  <span>{s.title}</span>
                  <span className="muted">{s.key}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {share && gig && (
        <Sheet title="Pozovi bend" onClose={() => setShare(false)}>
          <ShareCode code={gig.code} />
          <button className="btn danger" onClick={endGig}>Završi svirku</button>
        </Sheet>
      )}
    </main>
  )
}

function confirmEnd() {
  return window.confirm('Završiti svirku za sve?')
}

function ShareCode({ code }: { code: string }) {
  const [svg, setSvg] = useState('')
  const url = `${location.origin}/s/${code}`
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setSvg)
  }, [url])
  return (
    <div className="share">
      <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="code-big">{code}</div>
      <div className="muted small">{url}</div>
    </div>
  )
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose}>Zatvori</button>
        </div>
        {children}
      </div>
    </div>
  )
}
