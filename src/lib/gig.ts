import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Gig, type Song } from './supabase'

const SONGS_CACHE = 'svirka.songs'

export function cachedSongs(): Song[] {
  try {
    return JSON.parse(localStorage.getItem(SONGS_CACHE) || '[]')
  } catch {
    return []
  }
}

export async function loadSongs(): Promise<Song[]> {
  const { data, error } = await supabase
    .from('songs')
    .select('id,title,artist,key,bpm,chordpro')
    .order('title')
  if (error || !data) return cachedSongs()
  localStorage.setItem(SONGS_CACHE, JSON.stringify(data))
  return data
}

// Prati svirku uživo. Kad se veza vrati, ponovo pročita stanje i sustigne vođu.
export function useGig(gigId: string | null) {
  const [gig, setGig] = useState<Gig | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [subscribed, setSubscribed] = useState(false)
  const latest = useRef<string>('')

  const accept = useCallback((g: Gig) => {
    // ne vraćaj se na starije stanje
    if (g.updated_at < latest.current) return
    latest.current = g.updated_at
    setGig(g)
  }, [])

  const refetch = useCallback(async () => {
    if (!gigId) return
    const { data } = await supabase.from('gigs').select('*').eq('id', gigId).single()
    if (data) accept(data as Gig)
  }, [gigId, accept])

  useEffect(() => {
    if (!gigId) return
    refetch()
    const channel = supabase
      .channel(`gig:${gigId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'gigs', filter: `id=eq.${gigId}` },
        (p) => accept(p.new as Gig),
      )
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED'
        setSubscribed(ok)
        if (ok) refetch()
      })

    const onOnline = () => {
      setOnline(true)
      refetch()
    }
    const onOffline = () => setOnline(false)
    const onVis = () => {
      if (document.visibilityState === 'visible') refetch()
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVis)
    // rezervna provjera svakih 15 s, za slučaj da je poruka propuštena
    const timer = setInterval(refetch, 15000)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVis)
      supabase.removeChannel(channel)
    }
  }, [gigId, refetch, accept])

  return { gig, setGig: accept, connected: online && subscribed, refetch }
}

export function newCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}
