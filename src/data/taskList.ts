import { sampleDate, type TaskCategory } from './home'
import { shareSamples, taskGroups } from './taskCategorySamples'

export type TaskListItem = {
  id: string
  title: string
  date: string
  details?: string
  category?: 'projects'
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

export function getTaskNotes(userId: string | undefined): string {
  return userId ? sessionStorage.getItem(`${taskNotesKey}:${userId}`) ?? '' : ''
}

export function saveTaskNotes(userId: string | undefined, notes: string) {
  if (userId) sessionStorage.setItem(`${taskNotesKey}:${userId}`, notes)
}

export function deleteTaskNotes(userId: string | undefined) {
  if (userId) sessionStorage.removeItem(`${taskNotesKey}:${userId}`)
}

export function getRegisteredTasks(): TaskListItem[] {
  return JSON.parse(sessionStorage.getItem(registrationKey) ?? '[]')
}

function getDeletedIds(): Set<string> {
  return new Set(JSON.parse(sessionStorage.getItem(deletedTasksKey) ?? '[]'))
}

function getTasks(category?: TaskCategory['id']): TaskListItem[] {
  if (!category) return [...getRegisteredTasks(), ...sampleTasks]

  const group = taskGroups.find(({ id }) => id === category)
  if (group) {
    const date = new Date(sampleDate)
    if (category === 'tomorrow') date.setUTCDate(date.getUTCDate() + 1)

    return group.items.map((title, index) => ({
      id: `category-${category}-${index}`,
      title,
      date: date.toISOString().slice(0, 10),
      completed: false,
      progress: 0,
    }))
  }

  if (category === 'shared' || category === 'projects') {
    const registeredTasks = category === 'projects'
      ? getRegisteredTasks().filter((task) => task.category === category)
      : []

    return [...registeredTasks, {
      ...shareSamples[category],
      id: `category-${category}-0`,
      date: sampleDate,
      completed: false,
      progress: 0,
    }]
  }

  return []
}

export function getTaskList(category?: TaskCategory['id']): TaskListItem[] {
  const deletedIds = getDeletedIds()
  return getTasks(category).filter((task) => !deletedIds.has(task.id))
}

export function getDeletedTasks(category?: TaskCategory['id']): TaskListItem[] {
  const tasksById = new Map(getTasks(category).map((task) => [task.id, task]))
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

export function addRegisteredTask(title: string, date: string, details: string, category?: TaskListItem['category']) {
  const task: TaskListItem = {
    id: crypto.randomUUID(),
    title,
    date,
    details,
    category,
    completed: false,
    progress: 0,
  }

  sessionStorage.setItem(registrationKey, JSON.stringify([task, ...getRegisteredTasks()]))
}
