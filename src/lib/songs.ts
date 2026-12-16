import { useEffect, useState } from 'react'
import { supabase, type Song } from './supabase'

// Sve pjesme se čuvaju na telefonu, da rade i bez interneta.
const KEY = 'svirka.songs.v2'
type Cached = Song & { updated_at: string }

let songs: Cached[] = read()
const listeners = new Set<(s: Song[]) => void>()

function read(): Cached[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

function sortTitle(a: Song, b: Song) {
  return a.title.localeCompare(b.title, 'sr')
}

function publish(next: Cached[]) {
  songs = next.sort(sortTitle)
  try {
    localStorage.setItem(KEY, JSON.stringify(songs))
  } catch {
    // pun prostor: zadrži bar u memoriji
  }
  listeners.forEach((l) => l(songs))
}

export function cachedSongs(): Song[] {
  return songs
}

let running: Promise<Song[]> | null = null

// Skine samo nove i izmijenjene pjesme; izbaci obrisane.
export function syncSongs(): Promise<Song[]> {
  if (running) return running
  running = (async () => {
    try {
      const { data: index, error } = await supabase.from('songs').select('id,updated_at')
      if (error || !index) return songs
      const have = new Map(songs.map((s) => [s.id, s]))
      const changed = index.filter((r) => have.get(r.id)?.updated_at !== r.updated_at).map((r) => r.id)
      let fresh: Cached[] = []
      for (let i = 0; i < changed.length; i += 100) {
        const { data, error } = await supabase
          .from('songs')
          .select('id,title,artist,key,bpm,chordpro,updated_at')
          .in('id', changed.slice(i, i + 100))
        if (error || !data) return songs
        fresh = fresh.concat(data as Cached[])
      }
      const keep = new Set(index.map((r) => r.id))
      const byId = new Map(songs.filter((s) => keep.has(s.id)).map((s) => [s.id, s]))
      fresh.forEach((s) => byId.set(s.id, s))
      const removed = songs.length - [...songs].filter((s) => keep.has(s.id)).length
      if (fresh.length || removed) publish([...byId.values()])
      return songs
    } catch {
      return songs
    } finally {
      running = null
    }
  })()
  return running
}

export function useSongs(): Song[] {
  const [list, setList] = useState<Song[]>(songs)
  useEffect(() => {
    listeners.add(setList)
    syncSongs()
    const onOnline = () => syncSongs()
    window.addEventListener('online', onOnline)
    return () => {
      listeners.delete(setList)
      window.removeEventListener('online', onOnline)
    }
  }, [])
  return list
}
