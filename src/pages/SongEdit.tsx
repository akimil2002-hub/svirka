import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SongView } from '../components/SongView'
import { chordsOverLyricsToChordPro, guessKey, looksLikeChordPro } from '../lib/convert'
import { syncSongs } from '../lib/songs'
import { supabase, type Song } from '../lib/supabase'

const EMPTY = { title: '', artist: '', key: '', bpm: '', chordpro: '' }

export function SongEdit() {
  const { id } = useParams()
  const isNew = !id || id === 'nova'
  const nav = useNavigate()
  const [f, setF] = useState(EMPTY)
  const [loading, setLoading] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (isNew) return
    supabase
      .from('songs')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data }) => {
        if (data) {
          const s = data as Song
          setF({ title: s.title, artist: s.artist ?? '', key: s.key ?? '', bpm: s.bpm ? String(s.bpm) : '', chordpro: s.chordpro })
        } else setError('Pjesma nije nađena.')
        setLoading(false)
      })
  }, [id, isNew])

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }))

  function convert() {
    if (looksLikeChordPro(f.chordpro)) {
      setMsg('Tekst je već u ChordPro obliku.')
      return
    }
    const out = chordsOverLyricsToChordPro(f.chordpro)
    const key = f.key || guessKey(out) || ''
    setF((p) => ({ ...p, chordpro: out, key }))
    setMsg(!f.key && key ? `Pretvoreno. Predložen tonalitet: ${key} (provjeri).` : 'Pretvoreno. Provjeri pregled ispod.')
  }

  async function save() {
    setBusy(true)
    setError('')
    const row = {
      title: f.title.trim(),
      artist: f.artist.trim() || null,
      key: f.key.trim() || null,
      bpm: f.bpm ? Number(f.bpm) : null,
      chordpro: f.chordpro,
    }
    const res = isNew
      ? await supabase.from('songs').insert(row).select('id').single()
      : await supabase.from('songs').update(row).eq('id', id).select('id').single()
    setBusy(false)
    if (res.error) {
      setError('Nije sačuvano. Provjeri internet i probaj ponovo.')
      return
    }
    await syncSongs()
    nav('/vodja/pjesme')
  }

  async function remove() {
    if (!window.confirm(`Sigurno obrisati "${f.title}"?`)) return
    setBusy(true)
    const { error } = await supabase.from('songs').delete().eq('id', id)
    setBusy(false)
    if (error) {
      setError('Nije obrisano. Provjeri internet.')
      return
    }
    await syncSongs()
    nav('/vodja/pjesme')
  }

  if (loading) return <main className="page center muted">Učitavam...</main>

  const preview: Song = {
    id: 'preview',
    title: f.title || 'Bez naslova',
    artist: f.artist || null,
    key: f.key || null,
    bpm: f.bpm ? Number(f.bpm) : null,
    chordpro: f.chordpro,
  }

  return (
    <main className="page edit-page">
      <div className="navbar">
        <button className="icon-btn" onClick={() => nav('/vodja/pjesme')}>‹ Pjesme</button>
        <h1>{isNew ? 'Nova pjesma' : 'Izmjena'}</h1>
        <button className="icon-btn strong" disabled={busy || !f.title.trim()} onClick={save}>Sačuvaj</button>
      </div>
      {error && <div className="error">{error}</div>}

      <div className="card stack">
        <label className="label">Naslov</label>
        <input className="input" value={f.title} onChange={set('title')} />
        <label className="label">Izvođač</label>
        <input className="input" value={f.artist} onChange={set('artist')} />
        <div className="two">
          <div className="stack">
            <label className="label">Tonalitet</label>
            <input className="input" value={f.key} onChange={set('key')} placeholder="npr. Am" autoCapitalize="none" />
          </div>
          <div className="stack">
            <label className="label">BPM</label>
            <input className="input" value={f.bpm} onChange={set('bpm')} inputMode="numeric" placeholder="120" />
          </div>
        </div>
      </div>

      <div className="card stack">
        <label className="label">Tekst s akordima</label>
        <textarea
          className="input textarea"
          value={f.chordpro}
          onChange={set('chordpro')}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder={'Zalijepi tekst s akordima iznad riječi,\npa pritisni Pretvori.\n\nAm        Dm\nSvjetla se gase'}
        />
        <button className="btn secondary" disabled={!f.chordpro.trim()} onClick={convert}>Pretvori akorde iznad riječi</button>
        {msg && <div className="muted small">{msg}</div>}
      </div>

      <h2 className="sub">Pregled</h2>
      <div className="card preview">
        <SongView song={preview} />
      </div>

      {!isNew && (
        <button className="btn danger" disabled={busy} onClick={remove}>Obriši pjesmu</button>
      )}
    </main>
  )
}
