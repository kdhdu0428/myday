import { useContext, useEffect, useState } from 'react'
import { AuthUserContext } from './authUser'
import { privateRequest } from './privateSession'
import { supabase } from './supabase'
import { importanceSetupMessage } from './taskImportance'

export const sharedTaskCategories = {
  shared: { code: 'shared_task', label: '공유 일정 및 업무' },
  projects: { code: 'project_progress', label: '프로젝트 진행사항 정리' },
} as const

export type SharedTaskCategory = keyof typeof sharedTaskCategories
const sharedTaskCategoryValues = Object.values(sharedTaskCategories).flatMap(({ code, label }) => [code, label])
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
  actor_nicknames?: {
    creator_recorded: boolean
    creator_name: string | null
    deleter_recorded: boolean
    deleter_name: string | null
    editor_name: string | null
  } | null
  user_id: string | null
  is_important?: boolean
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
  groupIds?: string[], importantOnly = false, includeActorNicknames = false) {
  const userId = useContext(AuthUserContext)?.id
  const [result, setResult] = useState<SharedTaskQuery>({ status: 'loading' })

  useEffect(() => {
    if (!enabled || (importantOnly && !userId)) return
    let controller = new AbortController()

    async function load(signal: AbortSignal, initialLoad = false) {
      if (initialLoad) setResult({ status: 'loading' })
      if (!supabase) {
        setResult({ status: 'error', message: 'Supabase 연결 설정을 확인해 주세요.' })
        return
      }

      const rows: SharedTask[] = []
      const pageSize = 500
      let hasDeletionColumns = true
      let hasActorColumns = includeActorNicknames && Boolean(userId)
      let hasGroupColumns = true
      let hasGroupName = includeGroupName
      let hasImportance = Boolean(userId)
      let lastId: string | undefined
      try {
        const requestSignal = userId ? privateRequest(userId, signal) : signal
        for (let offset = 0; !requestSignal.aborted;) {
          const baseColumns = 'id,category,title,date,content,notes,status,created_at,updated_at,user_id' +
            (hasImportance ? `,importance:shared_task_importance${importantOnly ? '!inner' : ''}(task_id)` : '')
          const groupColumns = hasGroupName ? ',group_id,group_name:shared_task_group_name' : ',group_id'
          const columns = hasGroupColumns ? baseColumns + groupColumns : baseColumns
          const table = supabase.from('shared_tasks')
          const deletionColumns = hasDeletionColumns ? ',deleted_at' : ''
          const actorColumns = hasActorColumns ? ',actor_nicknames:shared_task_actor_nicknames' : ''
          const selection = table.select(columns + deletionColumns + actorColumns)
          const query = selection.abortSignal(requestSignal)
          if (!importantOnly) query.order('updated_at', { ascending: false })
          query.order('id')
          if (importantOnly) query.limit(pageSize)
          else query.range(offset, offset + pageSize - 1)
          if (hasDeletionColumns) query.eq('is_deleted', deleted)
          if (groupIds?.length) query.in('group_id', groupIds)
          if (hasImportance && userId) query.eq('importance.user_id', userId)
          if (importantOnly) {
            query.in('category', sharedTaskCategoryValues)
            if (lastId) query.gt('id', lastId)
          }
          const { data, error } = await (savedOnly ? query.eq('status', 'saved') : query)
            .overrideTypes<(SharedTask & { importance?: { task_id: string }[] })[], { merge: false }>()
          if (requestSignal.aborted) return
          if (offset === 0 && hasImportance && error?.code === 'PGRST200') {
            if (importantOnly) {
              setResult({ status: 'error', message: importanceSetupMessage })
              return
            }
            hasImportance = false
            continue
          }
          if (offset === 0 && hasGroupName && error &&
              (error.code === '42703' || error.code === '42501') && error.message.includes('shared_task_group_name')) {
            hasGroupName = false
            continue
          }
          if (!importantOnly && error?.code === '42703' && hasGroupColumns && offset === 0 && error.message.includes('group_id')) {
            hasGroupColumns = false
            continue
          }
          if (offset === 0 && hasActorColumns && error?.code === '42703' &&
              error.message.includes('shared_task_actor_nicknames')) {
            hasActorColumns = false
            continue
          }
          if (error?.code === '42703' && hasDeletionColumns && offset === 0 &&
              (error.message.includes('deleted_at') || error.message.includes('is_deleted'))) {
            if (deleted || importantOnly) {
              setResult({ status: 'error', message: importantOnly
                ? importanceSetupMessage : '삭제된 업무를 조회하려면 데이터베이스 설정을 완료해야 합니다.' })
              return
            }
            hasDeletionColumns = false
            continue
          }
          if (error) throw error
          rows.push(...data.map(({ importance, ...row }) => ({
            ...row,
            is_important: Boolean(importance?.length),
          })))
          if (importantOnly ? data.length === 0 : data.length < pageSize) {
            if (importantOnly) rows.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
            setResult({ status: 'ready', rows, hasActorColumns })
            return
          }
          lastId = data[data.length - 1].id
          offset += pageSize
        }
      } catch {
        if (!signal.aborted) {
          setResult({ status: 'error', message: '공유 업무를 불러오지 못했습니다.' })
        }
      }
    }

    function reload() {
      controller.abort()
      controller = new AbortController()
      void load(controller.signal)
    }

    function reloadRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) reload()
    }

    function onStorage(event: StorageEvent) {
      if (event.key === importantTasksChangedEvent) reload()
    }

    void load(controller.signal, true)
    window.addEventListener('pageshow', reloadRestoredPage)
    if (userId) {
      window.addEventListener(importantTasksChangedEvent, reload)
      window.addEventListener('storage', onStorage)
    }
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', reloadRestoredPage)
      window.removeEventListener(importantTasksChangedEvent, reload)
      window.removeEventListener('storage', onStorage)
    }
  }, [enabled, savedOnly, revision, deleted, includeGroupName, groupIds, importantOnly, includeActorNicknames, userId])

  function updateTaskGroup(task: SharedTaskGroupUpdate) {
    setResult((previous) => {
      if (previous.status !== 'ready') return previous
      return {
        ...previous,
        rows: previous.rows.map((row) => row.id === task.id ? { ...row, ...task } : row),
      }
    })
  }

  function updateTaskImportance(id: string, important: boolean) {
    setResult((previous) => {
      if (previous.status !== 'ready') return previous
      return {
        ...previous,
        rows: importantOnly && !important ? previous.rows.filter((row) => row.id !== id)
          : previous.rows.map((row) => row.id === id ? { ...row, is_important: important } : row),
      }
    })
  }

  return { ...result, updateTaskGroup, updateTaskImportance }
}

export async function setSharedTaskImportance(userId: string | undefined, taskId: string, important: boolean) {
  if (!supabase || !userId) throw new Error('로그인 상태를 확인해 주세요.')
  const signal = privateRequest(userId)
  const table = supabase.from('shared_task_importance')
  const request = important
    ? table.upsert({ user_id: userId, task_id: taskId }, { ignoreDuplicates: true })
    : table.delete().eq('user_id', userId).eq('task_id', taskId)
  const { error } = await request.abortSignal(signal)
  signal.throwIfAborted()
  if (error) {
    throw new Error(error.code === 'PGRST205' || error.code === '42P01'
      ? importanceSetupMessage : '핵심 업무 설정을 저장하지 못했습니다.')
  }
  notifyImportantSharedTasksChanged()
}

const importantTasksChangedEvent = 'my-day:important-shared-tasks-changed'

export function notifyImportantSharedTasksChanged() {
  window.dispatchEvent(new Event(importantTasksChangedEvent))
  try {
    window.localStorage.setItem(importantTasksChangedEvent, `${Date.now()}-${Math.random()}`)
  } catch {
    // A restored page still reloads the latest saved tasks.
  }
}

export function useImportantSharedTasks(enabled: boolean) {
  return useSharedTasks(enabled, false, 0, false, false, undefined, true)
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
