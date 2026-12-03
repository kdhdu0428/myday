import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export const sharedTaskCategories = {
  shared: { code: 'shared_task', label: '공유 일정 및 업무' },
  projects: { code: 'project_progress', label: '프로젝트 진행사항 정리' },
} as const

export type SharedTaskCategory = keyof typeof sharedTaskCategories
export type SharedTask = {
  id: string
  category: string
  title: string
  date: string | null
  content: string | null
  notes: string | null
  status: 'draft' | 'saved'
  created_at: string
  updated_at: string
}

export function inSharedTaskCategory(task: SharedTask, category: SharedTaskCategory) {
  const { code, label } = sharedTaskCategories[category]
  return task.category === code || task.category === label
}

type SharedTaskQuery =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rows: SharedTask[] }

export function useSharedTasks(enabled: boolean, savedOnly: boolean, revision = 0) {
  const [result, setResult] = useState<SharedTaskQuery>({ status: 'loading' })

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()

    async function load() {
      setResult({ status: 'loading' })
      if (!supabase) {
        setResult({ status: 'error', message: 'Supabase 연결 설정을 확인해 주세요.' })
        return
      }

      const rows: SharedTask[] = []
      const pageSize = 500
      try {
        for (let offset = 0; !controller.signal.aborted; offset += pageSize) {
          const query = supabase.from('shared_tasks')
            .select('id,category,title,date,content,notes,status,created_at,updated_at')
            .order('updated_at', { ascending: false })
            .order('id')
            .range(offset, offset + pageSize - 1)
            .abortSignal(controller.signal)
          const { data, error } = await (savedOnly ? query.eq('status', 'saved') : query)
          if (controller.signal.aborted) return
          if (error) throw error
          rows.push(...data)
          if (data.length < pageSize) {
            setResult({ status: 'ready', rows })
            return
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ status: 'error', message: '공유 업무를 불러오지 못했습니다.' })
        }
      }
    }

    void load()
    return () => controller.abort()
  }, [enabled, savedOnly, revision])

  return result
}
