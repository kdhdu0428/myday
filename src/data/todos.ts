import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

type TodoListRow = {
  id: string
  title: string
  due_date: string | null
  description: string | null
  is_completed: boolean
}

type Todo = TodoListRow & { completed_at: string | null }
type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T }

const listColumns = 'id,title,due_date,description,is_completed'
const detailColumns = `${listColumns},completed_at` as const
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function readTodos() {
  if (!supabase) throw new Error('Supabase 연결 설정을 확인해 주세요.')
  return supabase.from('todos')
}

async function fetchTodos(signal: AbortSignal): Promise<TodoListRow[]> {
  const rows: TodoListRow[] = []
  let lastId: string | undefined

  while (!signal.aborted) {
    const query = readTodos().select(listColumns).order('id').limit(500).abortSignal(signal)
    const { data, error } = await (lastId ? query.gt('id', lastId) : query)
    if (error) throw error
    if (data.length === 0) break

    rows.push(...data)
    lastId = data[data.length - 1].id
  }

  return rows.sort((a, b) => (b.due_date ?? '').localeCompare(a.due_date ?? ''))
}

async function fetchTodo(signal: AbortSignal, id: string): Promise<Todo | null> {
  if (!uuidPattern.test(id)) return null

  const { data, error } = await readTodos()
    .select(detailColumns)
    .eq('id', id)
    .abortSignal(signal)
    .maybeSingle()

  if (error) throw error
  return data
}

async function updateTodo(id: string, values: Partial<Omit<Todo, 'id'>>, previousCompleted?: boolean) {
  const query = readTodos().update(values).eq('id', id)
  if (previousCompleted !== undefined) query.eq('is_completed', previousCompleted)

  const { data, error } = await query.select(detailColumns).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('할 일이 변경되었거나 수정할 권한이 없어요. 화면을 새로고침해 주세요.')
  return data
}

export function saveTodoDetails(id: string, form: FormData) {
  const title = String(form.get('title') ?? '').trim()
  if (!title) throw new Error('제목을 입력해 주세요.')

  return updateTodo(id, {
    title,
    due_date: String(form.get('date') ?? '') || null,
    description: String(form.get('description') ?? '').trim() || null,
  })
}

export function toggleTodoCompletion(id: string, completed: boolean) {
  return updateTodo(id, {
    is_completed: !completed,
    completed_at: completed ? null : new Date().toISOString(),
  }, completed)
}

export async function deleteStoredTodo(id: string) {
  const { data, error } = await readTodos().delete().eq('id', id).select('id').maybeSingle()
  if (error) throw error
  if (!data) throw new Error('할 일이 이미 삭제되었거나 삭제할 권한이 없어요.')
}

export function useTodoMutation() {
  const pending = useRef(false)
  const [isPending, setIsPending] = useState(false)

  async function run(action: () => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setIsPending(true)

    try {
      await action()
    } catch (error) {
      const denied = typeof error === 'object' && error !== null &&
        'code' in error && error.code === '42501'
      window.alert(denied
        ? '이 할 일을 변경할 권한이 없어요.'
        : error instanceof Error ? error.message : '작업을 완료하지 못했어요. 다시 시도해 주세요.')
    } finally {
      pending.current = false
      setIsPending(false)
    }
  }

  return { isPending, run }
}

function useTodoQuery<T>(
  fetchData: (signal: AbortSignal, id: string) => Promise<T>,
  id = '',
  enabled = true,
) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller

    fetchData(signal, id).then(
      (data) => {
        if (!signal.aborted) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        if (signal.aborted) return
        const denied = typeof error === 'object' && error !== null &&
          'code' in error && error.code === '42501'
        const message = denied
          ? '할 일을 조회할 권한이 없어요.'
          : '할 일을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
        setState({ status: 'error', message })
      },
    )

    return () => controller.abort()
  }, [enabled, fetchData, id, revision])

  useEffect(() => {
    if (!enabled) return
    function refreshRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) setRevision(value => value + 1)
    }
    window.addEventListener('pageshow', refreshRestoredPage)
    return () => window.removeEventListener('pageshow', refreshRestoredPage)
  }, [enabled])

  function updateData(update: (data: T) => T) {
    setState(current => current.status === 'ready' ? { status: 'ready', data: update(current.data) } : current)
  }

  return { ...state, updateData }
}

export function useTodos(enabled: boolean) {
  return useTodoQuery(fetchTodos, '', enabled)
}

export function useTodo(id: string) {
  return useTodoQuery(fetchTodo, id)
}
