import { useEffect, useState } from 'react'
import { supabase, type Setlist } from './supabase'

// Set liste se čuvaju na telefonu, kao i pjesme.
const KEY = 'svirka.setlists'
let lists: Setlist[] = read()
const listeners = new Set<(s: Setlist[]) => void>()

function read(): Setlist[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

function publish(next: Setlist[]) {
  lists = [...next].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, 'sr'))
  localStorage.setItem(KEY, JSON.stringify(lists))
  listeners.forEach((l) => l(lists))
}

export function cachedSetlists() {
  return lists
}

export async function syncSetlists(): Promise<Setlist[]> {
  try {
    const { data, error } = await supabase.from('setlists').select('id,name,song_ids,position,updated_at')
    if (!error && data) publish(data as Setlist[])
  } catch {
    // nema veze
  }
  return lists
}

export function useSetlists(): Setlist[] {
  const [l, setL] = useState(lists)
  useEffect(() => {
    listeners.add(setL)
    syncSetlists()
    const on = () => syncSetlists()
    window.addEventListener('online', on)
    return () => {
      listeners.delete(setL)
      window.removeEventListener('online', on)
    }
  }, [])
  return l
}

// Sljedeća pjesma s liste: prva neodsvirana poslije pozicije pjesme koja je upravo puštena.
// Ako puštena nije na listi (van liste), nastavi poslije zadnje odsvirane s liste.
export function nextFromSetlist(list: string[], played: string[], justPlayed: string | null): string | null {
  const done = new Set(played)
  if (justPlayed) done.add(justPlayed)
  let from = justPlayed ? list.indexOf(justPlayed) : -1
  if (from < 0) {
    for (let i = played.length - 1; i >= 0 && from < 0; i--) from = list.indexOf(played[i])
  }
  for (let i = from + 1; i < list.length; i++) if (!done.has(list[i])) return list[i]
  return null
}
