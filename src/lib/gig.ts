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

export type Person = { key: string; name: string; role: 'leader' | 'member'; online: boolean }
export type Me = { key: string; name: string; role: 'leader' | 'member' }
type Handler = (event: string, payload: Record<string, unknown>) => void

// Stalni id ovog telefona (za listu povezanih)
export function deviceKey(): string {
  let k = localStorage.getItem('svirka.device')
  if (!k) {
    k = crypto.randomUUID()
    localStorage.setItem('svirka.device', k)
  }
  return k
}

export function useGig(gigId: string | null, me?: Me, onEvent?: Handler) {
  const [people, setPeople] = useState<Person[]>([])
  const seen = useRef(new Map<string, Person>())
  // zadnji znak života po telefonu; telefon koji zaspi ili izgubi mrežu nestane za ~30 s
  const lastPing = useRef(new Map<string, number>())
  const present = useRef(new Set<string>())
  const handler = useRef(onEvent)
  useEffect(() => {
    handler.current = onEvent
  })
  const meKey = me?.key
  const meName = me?.name
  const meRole = me?.role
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
    seen.current = new Map()
    lastPing.current = new Map()
    present.current = new Set()
    const channel = supabase
      .channel(`gig:${gigId}`, { config: { presence: { key: meKey ?? '' } } })
      // vođa šalje novo stanje direktno svima (brže od čekanja baze)
      .on('broadcast', { event: 'state' }, (msg) => accept(msg.payload as Gig))
      .on('broadcast', { event: 'suggest' }, (msg) => handler.current?.('suggest', msg.payload))
      .on('broadcast', { event: 'answer' }, (msg) => handler.current?.('answer', msg.payload))
      .on('broadcast', { event: 'ping' }, (msg) => {
        const k = String(msg.payload.key)
        lastPing.current.set(k, Date.now())
        if (!present.current.has(k)) return
        recompute()
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ name: string; role: 'leader' | 'member' }>()
        const now = Date.now()
        const online = new Set(Object.keys(state))
        for (const [key, metas] of Object.entries(state)) {
          const m = metas[0]
          if (!m) continue
          if (!present.current.has(key)) lastPing.current.set(key, now)
          seen.current.set(key, { key, name: m.name, role: m.role, online: true })
        }
        present.current = online
        recompute()
      })
      .subscribe((status) => {
        const ok = status === 'SUBSCRIBED'
        setSubscribed(ok)
        if (ok) {
          refetch()
          if (meKey && meName) channel.track({ name: meName, role: meRole })
        }
      })

    channelRef.current = channel

    function recompute() {
      const now = Date.now()
      for (const [key, p] of seen.current) {
        const alive = present.current.has(key) && now - (lastPing.current.get(key) ?? 0) < 30000
        seen.current.set(key, { ...p, online: alive })
      }
      setPeople([...seen.current.values()])
    }
    const pinger = setInterval(() => {
      if (meKey) channel.send({ type: 'broadcast', event: 'ping', payload: { key: meKey } })
      recompute()
    }, 8000)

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
      clearInterval(pinger)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVis)
      channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [gigId, refetch, accept, meKey, meName, meRole])

  // samo vođa: javi svima novo stanje (već sačuvano u bazi)
  const broadcast = useCallback((g: Gig) => {
    channelRef.current?.send({ type: 'broadcast', event: 'state', payload: g })
  }, [])

  const send = useCallback((event: string, payload: Record<string, unknown>) => {
    channelRef.current?.send({ type: 'broadcast', event, payload })
  }, [])

  return { gig, setGig: accept, broadcast, send, people, connected: online && subscribed, refetch }
}

export function newCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}
