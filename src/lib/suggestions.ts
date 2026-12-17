import { supabase } from './supabase'

export type Suggestion = {
  id: string
  gig_id: string
  song_id: string
  name: string
  status: 'pending' | 'accepted' | 'rejected'
  created_at: string
}

export async function loadSuggestions(gigId: string): Promise<Suggestion[] | null> {
  try {
    const { data, error } = await supabase
      .from('suggestions')
      .select('*')
      .eq('gig_id', gigId)
      .order('created_at')
    return error ? null : (data as Suggestion[])
  } catch {
    return null
  }
}
