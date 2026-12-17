import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

if (!url || !key) {
  throw new Error('Nedostaje VITE_SUPABASE_URL ili VITE_SUPABASE_PUBLISHABLE_KEY u .env')
}

export const supabase = createClient(url, key, {
  realtime: { params: { eventsPerSecond: 10 } },
})

export type Song = {
  id: string
  title: string
  artist: string | null
  key: string | null
  bpm: number | null
  chordpro: string
}

export type Gig = {
  id: string
  code: string
  leader_id: string
  current_song_id: string | null
  next_song_id: string | null
  setlist_id: string | null
  played_ids: string[]
  ended_at: string | null
  updated_at: string
}

export type Setlist = {
  id: string
  name: string
  song_ids: string[]
  position: number
  updated_at: string
}
