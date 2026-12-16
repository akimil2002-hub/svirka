import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase, type Gig } from './supabase'

// Prati svirku uživo. Kad se veza vrati, ponovo pročita stanje i sustigne vođu.
function cachedGig(gigId: string | null): Gig | null {
  if (!gigId) return null
  try {
    return JSON.parse(localStorage.getItem(`svirka.gig.${gigId}`) || 'null')
  } catch {
    return null
  }
}

export function useGig(gigId: string | null) {
  const [gig, setGig] = useState<Gig | null>(() => cachedGig(gigId))
  const [online, setOnline] = useState(navigator.onLine)
  const [subscribed, setSubscribed] = useState(false)
  const latest = useRef<string>('')
  const channelRef = useRef<RealtimeChannel | null>(null)

  const accept = useCallback((g: Gig) => {
    // ne vraćaj se na starije stanje
    if (g.updated_at < latest.current) return
    latest.current = g.updated_at
    setGig(g)
    localStorage.setItem(`svirka.gig.${g.id}`, JSON.stringify(g))
  }, [])

  const refetch = useCallback(async () => {
    if (!gigId) return
    try {
      const { data } = await supabase.from('gigs').select('*').eq('id', gigId).single()
      if (data) accept(data as Gig)
    } catch {
      // nema veze; probaćemo opet
    }
  }, [gigId, accept])

  useEffect(() => {
    if (!gigId) return
    const c = cachedGig(gigId)
    if (c) accept(c)
    refetch()
    const channel = supabase
      .channel(`gig:${gigId}`)
      // vođa šalje novo stanje direktno svima (brže od čekanja baze)
      .on('broadcast', { event: 'state' }, (msg) => accept(msg.payload as Gig))
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED'
        setSubscribed(ok)
        if (ok) refetch()
      })

    channelRef.current = channel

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
      channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [gigId, refetch, accept])

  // samo vođa: javi svima novo stanje (već sačuvano u bazi)
  const broadcast = useCallback((g: Gig) => {
    channelRef.current?.send({ type: 'broadcast', event: 'state', payload: g })
  }, [])

  return { gig, setGig: accept, broadcast, connected: online && subscribed, refetch }
}

export function newCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}
