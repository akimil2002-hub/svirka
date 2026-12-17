import { useMemo } from 'react'
import { parseChordPro } from '../lib/chordpro'
import type { Song } from '../lib/supabase'

export function SongView({ song, lyricsOnly = false }: { song: Song; lyricsOnly?: boolean }) {
  const lines = useMemo(() => parseChordPro(song.chordpro), [song.chordpro])
  return (
    <article className="song">
      <header className="song-head">
        <h1>{song.title}</h1>
        <div className="song-meta">
          {song.artist && <span>{song.artist}</span>}
          {song.key && !lyricsOnly && <span className="pill">{song.key}</span>}
          {song.bpm && <span className="pill">{song.bpm} BPM</span>}
        </div>
      </header>
      {!song.chordpro.trim() && <div className="muted empty-song">Tekst još nije unesen.</div>}
      <div className={lyricsOnly ? 'song-body big-lyrics' : 'song-body'}>
        {lines.map((l, i) => {
          if (l.kind === 'empty') return <div key={i} className="gap" />
          if (l.kind === 'comment') return <div key={i} className="section">{l.text}</div>
          const chordsOnly = l.segments.every((s) => !s.text.trim())
          if (lyricsOnly) {
            if (chordsOnly) return null
            return (
              <div key={i} className={l.chorus ? 'line chorus lyrics-only' : 'line lyrics-only'}>
                {l.segments.map((s) => s.text).join('').replace(/\s+/g, ' ').trim()}
              </div>
            )
          }
          if (chordsOnly) {
            return (
              <div key={i} className={l.chorus ? 'line chords-only chorus' : 'line chords-only'}>
                {l.segments.filter((s) => s.chord).map((s, j) => (
                  <span key={j} className="chord">{s.chord}</span>
                ))}
              </div>
            )
          }
          return (
            <div key={i} className={l.chorus ? 'line chorus' : 'line'}>
              {l.segments.map((s, j) => (
                <span key={j} className="seg">
                  <span className="chord">{s.chord ?? ' '}</span>
                  <span className="lyric">{s.text || ' '}</span>
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </article>
  )
}
