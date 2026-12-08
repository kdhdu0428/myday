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
  deleted_at?: string | null
  created_by_name?: string | null
  updated_by_name?: string | null
  deleted_by_name?: string | null
  user_id: string | null
  group_id?: string | null
  group_name?: string | null
}

export type SharedTaskGroupUpdate = Pick<SharedTask, 'id' | 'group_id' | 'group_name' | 'updated_at'>

export function inSharedTaskCategory(task: SharedTask, category: SharedTaskCategory) {
  const { code, label } = sharedTaskCategories[category]
  return task.category === code || task.category === label
}

type SharedTaskQuery =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rows: SharedTask[]; hasActorColumns: boolean }

export function useSharedTasks(enabled: boolean, savedOnly: boolean, revision = 0, deleted = false, includeGroupName = true,
  groupIds?: string[]) {
  const [result, setResult] = useState<SharedTaskQuery>({ status: 'loading' })

  useEffect(() => {
    if (!enabled) return
    let controller = new AbortController()

    async function load(signal: AbortSignal) {
      setResult({ status: 'loading' })
      if (!supabase) {
        setResult({ status: 'error', message: 'Supabase 연결 설정을 확인해 주세요.' })
        return
      }

      const rows: SharedTask[] = []
      const pageSize = 500
      let hasDeletionColumns = true
      let hasActorColumns = true
      let hasGroupColumns = true
      let hasGroupName = includeGroupName
      try {
        for (let offset = 0; !signal.aborted;) {
          const baseColumns = 'id,category,title,date,content,notes,status,created_at,updated_at,user_id'
          const groupColumns = hasGroupName ? ',group_id,group_name:shared_task_group_name' : ',group_id'
          const columns = hasGroupColumns ? baseColumns + groupColumns : baseColumns
          const table = supabase.from('shared_tasks')
          const selection = hasActorColumns
            ? table.select(`${columns},deleted_at,created_by_name,updated_by_name,deleted_by_name`)
            : hasDeletionColumns ? table.select(`${columns},deleted_at`) : table.select(columns)
          const query = selection
            .order('updated_at', { ascending: false })
            .order('id')
            .range(offset, offset + pageSize - 1)
            .abortSignal(signal)
          if (hasDeletionColumns) query.eq('is_deleted', deleted)
          if (groupIds?.length) query.in('group_id', groupIds)
          const { data, error } = await (savedOnly ? query.eq('status', 'saved') : query)
            .overrideTypes<SharedTask[], { merge: false }>()
          if (signal.aborted) return
          if (offset === 0 && hasGroupName && error &&
              (error.code === '42703' || error.code === '42501') && error.message.includes('shared_task_group_name')) {
            hasGroupName = false
            continue
          }
          if (error?.code === '42703' && hasGroupColumns && offset === 0 && error.message.includes('group_id')) {
            hasGroupColumns = false
            continue
          }
          if (error?.code === '42703' && hasActorColumns && offset === 0) {
            hasActorColumns = false
            continue
          }
          if (error?.code === '42703' && hasDeletionColumns && offset === 0) {
            if (deleted) {
              setResult({ status: 'error', message: '삭제된 업무를 조회하려면 데이터베이스 설정을 완료해야 합니다.' })
              return
            }
            hasDeletionColumns = false
            continue
          }
          if (error) throw error
          rows.push(...data)
          if (data.length < pageSize) {
            setResult({ status: 'ready', rows, hasActorColumns })
            return
          }
          offset += pageSize
        }
      } catch {
        if (!signal.aborted) {
          setResult({ status: 'error', message: '공유 업무를 불러오지 못했습니다.' })
        }
      }
    }

    function reloadRestoredPage(event: PageTransitionEvent) {
      if (!event.persisted) return
      controller.abort()
      controller = new AbortController()
      void load(controller.signal)
    }

    void load(controller.signal)
    window.addEventListener('pageshow', reloadRestoredPage)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', reloadRestoredPage)
    }
  }, [enabled, savedOnly, revision, deleted, includeGroupName, groupIds])

  function updateTaskGroup(task: SharedTaskGroupUpdate) {
    setResult((previous) => {
      if (previous.status !== 'ready') return previous
      return {
        ...previous,
        rows: previous.rows.map((row) => row.id === task.id ? { ...row, ...task } : row),
      }
    })
  }

  return { ...result, updateTaskGroup }
}

export async function setSharedTasksDeleted(ids: string[], deleted: boolean) {
  const updated = new Set<string>()
  if (!supabase) return { updated, schemaMissing: false }

  const batchSize = 100
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    try {
      const { data, error } = await supabase.from('shared_tasks')
        .update({ is_deleted: deleted })
        .in('id', ids.slice(offset, offset + batchSize))
        .eq('is_deleted', !deleted)
        .select('id')
      if (error?.code === '42703' || error?.code === 'PGRST204') {
        return { updated, schemaMissing: true }
      }
      if (!error) data?.forEach(({ id }) => updated.add(id))
    } catch {
      // Leave unconfirmed rows available for retry.
    }
  }
  return { updated, schemaMissing: false }
}
