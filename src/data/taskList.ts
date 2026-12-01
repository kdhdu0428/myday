export type TaskListItem = {
  id: string
  title: string
  date: string
  details?: string
} & ({ completed: false; progress: number } | { completed: true })

export const sampleTasks: TaskListItem[] = [
  { id: 'weekly-plan', title: '이번 주 일정 정리하기', date: '2026-12-01', completed: false, progress: 40 },
  { id: 'reading', title: '책 20쪽 읽기', date: '2026-12-02', completed: false, progress: 65 },
  { id: 'walk', title: '점심시간에 산책하기', date: '2026-12-01', completed: true },
  { id: 'desk', title: '책상 정리하기', date: '2026-11-30', completed: true },
  { id: 'journal', title: '하루를 짧게 기록하기', date: '2026-11-30', completed: true },
]

const registrationKey = 'my-day.registered-tasks'
const deletedTasksKey = 'my-day.deleted-sample-tasks'
const taskNotesKey = 'my-day.task-notes'

export function getTaskNotes(): string {
  return sessionStorage.getItem(taskNotesKey) ?? ''
}

export function saveTaskNotes(notes: string) {
  sessionStorage.setItem(taskNotesKey, notes)
}

export function deleteTaskNotes() {
  sessionStorage.removeItem(taskNotesKey)
}

export function getRegisteredTasks(): TaskListItem[] {
  return JSON.parse(sessionStorage.getItem(registrationKey) ?? '[]')
}

function getDeletedIds(): Set<string> {
  return new Set(JSON.parse(sessionStorage.getItem(deletedTasksKey) ?? '[]'))
}

export function getTaskList(): TaskListItem[] {
  const deletedIds = getDeletedIds()
  return [...getRegisteredTasks(), ...sampleTasks].filter((task) => !deletedIds.has(task.id))
}

export function getDeletedTasks(): TaskListItem[] {
  const tasksById = new Map([...getRegisteredTasks(), ...sampleTasks].map((task) => [task.id, task]))
  return [...getDeletedIds()].reverse().flatMap((id) => {
    const task = tasksById.get(id)
    return task ? [task] : []
  })
}

export function deleteTask(id: string) {
  const deletedIds = getDeletedIds()
  deletedIds.add(id)
  sessionStorage.setItem(deletedTasksKey, JSON.stringify([...deletedIds]))
}

export function restoreTask(id: string) {
  const deletedIds = getDeletedIds()
  deletedIds.delete(id)
  sessionStorage.setItem(deletedTasksKey, JSON.stringify([...deletedIds]))
}

export function addRegisteredTask(title: string, date: string, details: string) {
  const task: TaskListItem = {
    id: crypto.randomUUID(),
    title,
    date,
    details,
    completed: false,
    progress: 0,
  }

  sessionStorage.setItem(registrationKey, JSON.stringify([task, ...getRegisteredTasks()]))
}
