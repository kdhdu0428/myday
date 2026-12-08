import { supabase } from './supabase'

export type Group = {
  id: string
  name: string
  description: string
  created_on: string | null
  owner_id: string
  owner_name: string
  is_owner: boolean
  members: { id: string; name: string }[]
}

export async function listShareGroups(signal: AbortSignal) {
  return await supabase?.rpc('list_share_groups').abortSignal(signal)
}
