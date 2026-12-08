import { useContext, useEffect, useRef, useState } from 'react'
import { AuthUserContext } from './authUser'
import { privateRequest } from './privateSession'
import { supabase } from './supabase'
import { importanceSetupMessage, isImportanceColumnMissing } from './taskImportance'

type TodoListRow = {
  id: string
  title: string
  due_date: string | null
  description: string | null
  is_completed: boolean
  is_important?: boolean
}

type Todo = TodoListRow & { completed_at: string | null }
type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T }

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const todosChangedEvent = 'my-day:todos-changed'
const syncIntervalMs = 15_000

export function notifyTodosChanged() {
  window.dispatchEvent(new Event(todosChangedEvent))
  try {
    // A storage event reaches other tabs without sending any todo data.
    window.localStorage.setItem(todosChangedEvent, `${Date.now()}-${Math.random()}`)
  } catch {
    // Tabs can still reconcile on focus and through periodic reads.
  }
}

function readTodos() {
  if (!supabase) throw new Error('Supabase 연결 설정을 확인해 주세요.')
  return supabase.from('todos')
}

export function sortTodosByDueDate(rows: TodoListRow[]) {
  return rows.sort((a, b) => (b.due_date ?? '').localeCompare(a.due_date ?? ''))
}

async function fetchTodos(signal: AbortSignal, userId: string, deleted = false, importantOnly = false): Promise<TodoListRow[]> {
  signal = privateRequest(userId, signal)
  const rows: TodoListRow[] = []
  let lastId: string | undefined

  while (!signal.aborted) {
    const query = readTodos().select().eq('user_id', userId).order('id').limit(500).abortSignal(signal)
    if (deleted) query.not('deleted_at', 'is', null)
    else query.is('deleted_at', null)
    if (importantOnly) query.eq('is_important', true)
    const { data, error } = await (lastId ? query.gt('id', lastId) : query)
    if (error) throw error
    if (data.length === 0) break

    rows.push(...data)
    lastId = data[data.length - 1].id
  }

  return sortTodosByDueDate(rows)
}

const fetchActiveTodos = (signal: AbortSignal, userId: string) => fetchTodos(signal, userId)
const fetchImportantTodos = (signal: AbortSignal, userId: string) => fetchTodos(signal, userId, false, true)
const fetchDeletedTodos = (signal: AbortSignal, userId: string) => fetchTodos(signal, userId, true)

async function fetchTodo(signal: AbortSignal, userId: string, id: string): Promise<Todo | null> {
  if (!uuidPattern.test(id)) return null

  const { data, error } = await readTodos()
    .select()
    .eq('id', id)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .abortSignal(privateRequest(userId, signal))
    .maybeSingle()

  if (error) throw error
  return data
}

async function updateTodo(userId: string | undefined, id: string, values: Partial<Omit<Todo, 'id'>>, previousCompleted?: boolean) {
  const signal = privateRequest(userId)
  const query = readTodos().update(values).eq('id', id).eq('user_id', userId).is('deleted_at', null)
  if (previousCompleted !== undefined) query.eq('is_completed', previousCompleted)

  const { data, error } = await query.select().abortSignal(signal).maybeSingle()
  signal.throwIfAborted()
  if (error) throw error
  if (!data) throw new Error('할 일이 변경되었거나 수정할 권한이 없어요. 화면을 새로고침해 주세요.')
  notifyTodosChanged()
  return data
}

export function saveTodoDetails(userId: string | undefined, id: string, form: FormData, previousImportant?: boolean) {
  const title = String(form.get('title') ?? '').trim()
  if (!title) throw new Error('제목을 입력해 주세요.')

  const important = form.has('is_important')
  return updateTodo(userId, id, {
    title,
    due_date: String(form.get('date') ?? '') || null,
    description: String(form.get('description') ?? '').trim() || null,
    ...(important !== Boolean(previousImportant) && { is_important: important }),
  })
}

export function toggleTodoCompletion(userId: string | undefined, id: string, completed: boolean) {
  return updateTodo(userId, id, {
    is_completed: !completed,
    completed_at: completed ? null : new Date().toISOString(),
  }, completed)
}

export function setTodoImportance(userId: string | undefined, id: string, important: boolean) {
  return updateTodo(userId, id, { is_important: important })
}

export async function deleteStoredTodo(userId: string | undefined, id: string) {
  const signal = privateRequest(userId)
  const { data, error } = await readTodos()
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .is('deleted_at', null)
    .select('id')
    .abortSignal(signal)
    .maybeSingle()
  signal.throwIfAborted()
  if (error) throw error
  if (!data) throw new Error('할 일이 이미 삭제되었거나 삭제할 권한이 없어요.')
  notifyTodosChanged()
}

export async function restoreStoredTodo(userId: string | undefined, id: string): Promise<TodoListRow> {
  const signal = privateRequest(userId)
  const { data, error } = await readTodos()
    .update({ deleted_at: null })
    .eq('id', id)
    .eq('user_id', userId)
    .not('deleted_at', 'is', null)
    .select()
    .abortSignal(signal)
    .maybeSingle()
  signal.throwIfAborted()
  if (error) throw error
  if (!data) throw new Error('할 일이 이미 복원되었거나 복원할 권한이 없어요.')
  notifyTodosChanged()
  return data
}

export function useTodoMutation() {
  const pending = useRef(false)
  const [isPending, setIsPending] = useState(false)

  async function run(action: () => Promise<void>, showError: (message: string) => void = message => window.alert(message)) {
    if (pending.current) return
    pending.current = true
    setIsPending(true)

    try {
      await action()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      const denied = typeof error === 'object' && error !== null &&
        'code' in error && error.code === '42501'
      showError(isImportanceColumnMissing(error) ? importanceSetupMessage : denied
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
  fetchData: (signal: AbortSignal, userId: string, id: string) => Promise<T>,
  id = '',
  enabled = true,
  live = false,
) {
  const userId = useContext(AuthUserContext)?.id
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const isFetching = useRef(false)

  useEffect(() => {
    if (!enabled || !userId) return
    const controller = new AbortController()
    const { signal } = controller
    isFetching.current = true

    fetchData(signal, userId, id).then(
      (data) => {
        if (!signal.aborted) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        if (signal.aborted) return
        const denied = typeof error === 'object' && error !== null &&
          'code' in error && error.code === '42501'
        const message = isImportanceColumnMissing(error) ? importanceSetupMessage : denied
          ? '할 일을 조회할 권한이 없어요.'
          : '할 일을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
        setState({ status: 'error', message })
      },
    ).finally(() => {
      if (!signal.aborted) isFetching.current = false
    })

    return () => {
      controller.abort()
      isFetching.current = false
    }
  }, [enabled, fetchData, id, revision, userId])

  useEffect(() => {
    if (!enabled) return
    function refreshRestoredPage(event: PageTransitionEvent) {
      if (event.persisted) setRevision(value => value + 1)
    }
    window.addEventListener('pageshow', refreshRestoredPage)
    return () => window.removeEventListener('pageshow', refreshRestoredPage)
  }, [enabled])

  useEffect(() => {
    if (!enabled || !live) return

    function invalidate() {
      setRevision(value => value + 1)
    }

    function syncWhenVisible() {
      if (document.visibilityState === 'visible') invalidate()
    }

    function onStorage(event: StorageEvent) {
      if (event.key === todosChangedEvent) invalidate()
    }

    const timer = window.setInterval(() => {
      if (!isFetching.current) syncWhenVisible()
    }, syncIntervalMs)

    window.addEventListener(todosChangedEvent, invalidate)
    window.addEventListener('storage', onStorage)
    window.addEventListener('online', syncWhenVisible)
    document.addEventListener('visibilitychange', syncWhenVisible)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener(todosChangedEvent, invalidate)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('online', syncWhenVisible)
      document.removeEventListener('visibilitychange', syncWhenVisible)
    }
  }, [enabled, live])

  function updateData(update: (data: T) => T, initialData?: T) {
    setState(current => {
      if (current.status === 'ready') return { status: 'ready', data: update(current.data) }
      return initialData === undefined ? current : { status: 'ready', data: initialData }
    })
  }

  return { ...state, updateData }
}

export function useTodos(enabled: boolean, { live = false, importantOnly = false } = {}) {
  return useTodoQuery(importantOnly ? fetchImportantTodos : fetchActiveTodos, '', enabled, live)
}

export function useDeletedTodos(enabled: boolean) {
  return useTodoQuery(fetchDeletedTodos, '', enabled, true)
}

export function useTodo(id: string) {
  return useTodoQuery(fetchTodo, id, true, true)
}
