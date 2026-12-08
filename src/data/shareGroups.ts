import { useEffect, useState } from 'react'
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

type GroupOptions =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; groups: Group[] }

export function useShareGroupOptions(enabled = true) {
  const [options, setOptions] = useState<GroupOptions>({ status: 'loading' })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()

    async function load() {
      try {
        const result = await listShareGroups(controller.signal)
        if (controller.signal.aborted) return
        setOptions(result && !result.error && Array.isArray(result.data)
          ? { status: 'ready', groups: result.data }
          : { status: 'error' })
      } catch {
        if (!controller.signal.aborted) setOptions({ status: 'error' })
      }
    }

    void load()
    return () => controller.abort()
  }, [enabled])

  return options
}
