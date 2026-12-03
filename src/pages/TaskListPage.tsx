import { useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, type TaskCategory } from '../data/home'
import {
  deleteTask, deleteTaskNotes, getDeletedTasks, getTaskList, getTaskNotes, restoreTask, saveTaskNotes,
} from '../data/taskList'
import { deleteStoredTodo, toggleTodoCompletion, useTodoMutation, useTodos } from '../data/todos'
import { TaskRegistrationForm } from './TaskRegistrationPage'
import './TaskListPage.css'
import './TaskRegistrationPage.css'

const statuses = ['전체', '미완료', '완료'] as const
const taskPeriods = [
  { id: 'today', label: '하루' },
  { id: 'tomorrow', label: '내일' },
  { id: 'weekly', label: '주간' },
] as const

function offsetSampleDate(days: number) {
  const date = new Date(sampleDate)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const weekStartOffset = -new Date(sampleDate).getUTCDay()
const periodDates = {
  today: [sampleDate, sampleDate],
  tomorrow: [offsetSampleDate(1), offsetSampleDate(1)],
  weekly: [offsetSampleDate(weekStartOffset), offsetSampleDate(weekStartOffset + 6)],
} as const

function getDatePeriod(period: (typeof taskPeriods)[number]['id']) {
  const now = new Date()
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const startOffset = period === 'weekly' ? -date.getUTCDay() : Number(period === 'tomorrow')
  date.setUTCDate(date.getUTCDate() + startOffset)
  const start = date.toISOString().slice(0, 10)
  if (period === 'weekly') date.setUTCDate(date.getUTCDate() + 6)
  return [start, date.toISOString().slice(0, 10)]
}

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

export function TaskListPage({ category }: { category: TaskCategory | undefined }) {
  const categoryId = category?.id
  const datePeriod = categoryId === 'today' || categoryId === 'tomorrow' || categoryId === 'weekly'
    ? categoryId
    : undefined
  const usesSupabase = !categoryId || Boolean(datePeriod)
  const todoQuery = useTodos(usesSupabase)
  const { isPending, run } = useTodoMutation()
  const registrationDialog = useRef<HTMLDialogElement>(null)
  const [selectedStatus, setSelectedStatus] = useState<(typeof statuses)[number]>('전체')
  const [priorityPeriod, setPriorityPeriod] = useState<(typeof taskPeriods)[number]['id']>('today')
  const [hideDeleteButtons, setHideDeleteButtons] = useState(false)
  const [completionById, setCompletionById] = useState<Record<string, boolean>>({})
  const [remainingTasks, setRemainingTasks] = useState(() => usesSupabase ? [] : getTaskList(categoryId))
  const [deletedTasks, setDeletedTasks] = useState(() => usesSupabase ? [] : getDeletedTasks(categoryId))
  const [showDeletedTasks, setShowDeletedTasks] = useState(false)
  const [savedNotes, setSavedNotes] = useState(getTaskNotes)
  const [notes, setNotes] = useState(savedNotes)
  const isPriority = category?.id === 'priority'
  const period = datePeriod ? getDatePeriod(datePeriod) : isPriority ? periodDates[priorityPeriod] : undefined
  const isInSelectedPeriod = ({ date }: { date: string | null }) =>
    !period || (date !== null && date >= period[0] && date <= period[1])
  const visibleDeletedTasks = deletedTasks.filter(isInSelectedPeriod)
  const localTasks = remainingTasks.map((task) => ({
    ...task,
    completed: completionById[task.id] ?? task.completed,
    progress: task.completed ? 0 : task.progress,
  }))
  const storedTasks = todoQuery.status === 'ready' ? todoQuery.data.map((todo) => ({
    id: todo.id,
    title: todo.title,
    date: todo.due_date,
    details: todo.description,
    completed: todo.is_completed,
    progress: 0,
  })) : []
  const tasks = (usesSupabase ? storedTasks : localTasks).filter(isInSelectedPeriod)
  const isLoading = usesSupabase && todoQuery.status === 'loading'
  const loadError = usesSupabase && todoQuery.status === 'error' ? todoQuery.message : null
  const completedCount = tasks.filter((task) => task.completed).length
  const counts = [tasks.length, tasks.length - completedCount, completedCount]
  const visibleTasks = selectedStatus === '전체'
    ? tasks
    : tasks.filter((task) => task.completed === (selectedStatus === '완료'))

  function refreshTaskLists() {
    setRemainingTasks(getTaskList(category?.id))
    setDeletedTasks(getDeletedTasks(category?.id))
  }

  function removeTask(id: string) {
    if (usesSupabase) {
      if (isPending || !window.confirm('이 할 일을 삭제할까요?')) return
      void run(async () => {
        await deleteStoredTodo(id)
        todoQuery.updateData(rows => rows.filter(row => row.id !== id))
        window.alert('할 일을 삭제했습니다.')
        window.location.assign('?view=tasks')
      })
      return
    }

    deleteTask(id)
    refreshTaskLists()
  }

  function changeCompletion(id: string, completed: boolean) {
    if (usesSupabase) {
      void run(async () => {
        const updated = await toggleTodoCompletion(id, completed)
        todoQuery.updateData(rows => rows.map(row => row.id === id
          ? { ...row, is_completed: updated.is_completed }
          : row))
        window.alert(updated.is_completed ? '할 일을 완료했습니다.' : '할 일을 미완료로 변경했습니다.')
      })
      return
    }

    setCompletionById(previous => ({ ...previous, [id]: !completed }))
  }

  function recoverTask(id: string) {
    restoreTask(id)
    refreshTaskLists()
  }

  function saveNotes() {
    saveTaskNotes(notes)
    setSavedNotes(notes)
  }

  function deleteNotes() {
    deleteTaskNotes()
    setNotes('')
    setSavedNotes('')
  }

  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard task-page">
        <div className="task-page-heading">
          <div className="summary-title">
            <a href="?view=tasks" className={category?.id === 'shared' ? 'icon-box pink shared-task-icon' : 'icon-box pink'} aria-label="메인 할 일 목록으로 이동">
              <Icon name={category?.id === 'shared' || category?.id === 'projects' ? category.icon : 'tasks'} />
            </a>
            <h1 data-task-category={category?.id}>
              {category ? (
                <>
                  <span className={category.id === 'tomorrow' ? 'task-selected-category task-selected-category-tomorrow' : 'task-selected-category'}>
                    {category.id === 'today' ? <u>{category.title}</u> : category.title}
                  </span> 목록
                </>
              ) : '할 일 목록'}
            </h1>
          </div>
          {category?.id === 'projects' ? (
            <button type="button" className="more-button task-add" aria-haspopup="dialog"
              onClick={() => registrationDialog.current?.showModal()}>
              <Icon name="plus" />
              할 일 등록
            </button>
          ) : (
            <a href={category?.id === 'shared' ? '?view=share' : '?view=task-register'} className="more-button task-add">
              <Icon name="plus" />
              할 일 등록
            </a>
          )}
          {isPriority ? (
            <div className="task-category-nav" role="group" aria-label="핵심 업무 목록 기간">
              {taskPeriods.map(({ id, label }) => (
                <button key={id} type="button" className="more-button" aria-pressed={priorityPeriod === id}
                  onClick={() => setPriorityPeriod(id)}>
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <nav className="task-category-nav" aria-label="할 일 목록 기간">
              {taskPeriods.map(({ id, label }) => (
                <a key={id} href={`?view=tasks&category=${id}`} className="more-button"
                  aria-current={category?.id === id ? 'page' : undefined}>
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>

        <dl className="task-overview" data-task-category={category?.id}>
          {statuses.map((status, index) => (
            <div className="card" key={status}>
              <dt>{status}</dt>
              <dd>{isLoading || loadError ? '–' : <>{counts[index]}<span>개</span></>}</dd>
            </div>
          ))}
        </dl>

        <section className="card" aria-label="등록된 할 일" aria-busy={isLoading}>
          <div className="task-list-toolbar">
            <div className="task-filters" role="group" aria-label="완료 상태 필터">
              {statuses.map((status) => (
                <button type="button" key={status} aria-pressed={selectedStatus === status}
                  onClick={() => setSelectedStatus(status)}>
                  {status}
                </button>
              ))}
            </div>
            <button type="button" className="task-restore-toggle"
              disabled={usesSupabase}
              aria-expanded={showDeletedTasks} aria-controls="deleted-task-list"
              onClick={() => setShowDeletedTasks((visible) => !visible)}>
              삭제 항목 복원
            </button>
            <button type="button" className="task-delete-toggle"
              onClick={() => setHideDeleteButtons((hidden) => !hidden)}>
              {hideDeleteButtons ? '삭제버튼' : '삭제 버튼 숨기기'}
            </button>
          </div>

          <div id="deleted-task-list" className="task-deleted-panel" hidden={!showDeletedTasks}>
            <h2>삭제한 할 일</h2>
            {visibleDeletedTasks.length === 0 ? (
              <p>복원할 할 일이 없어요.</p>
            ) : (
              <ul className="task-list">
                {visibleDeletedTasks.map(({ id, title, date }) => (
                  <li className="task-deleted-row" key={id}>
                    <div>
                      <h3>{title}</h3>
                      <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>
                    </div>
                    <button type="button" className="more-button" aria-label={title + ' 복원'}
                      onClick={() => recoverTask(id)}>
                      복원
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isLoading || loadError || visibleTasks.length === 0 ? (
            <div className="task-empty">
              <span className="icon-box tasks"><Icon name="tasks" /></span>
              {loadError ? <p role="alert">{loadError}</p> : (
                <p role="status">{isLoading ? '할 일을 불러오는 중이에요.' :
                  tasks.length === 0 ? '등록된 할 일이 없어요.' : `${selectedStatus} 항목이 없어요.`}</p>
              )}
            </div>
          ) : (
            <ul className="task-list">
              {visibleTasks.map(({ id, title, date, details, completed, progress }) => {
                const detailHref = usesSupabase
                  ? `?view=task-register&step=2&id=${encodeURIComponent(id)}`
                  : '?view=task-register&step=2'

                return (
                  <li className={completed ? 'task-row task-row-completed' : 'task-row'} key={id}>
                    <input type="checkbox" checked={completed} aria-label={title + ' 완료 여부'} disabled={isPending}
                      onChange={() => changeCompletion(id, completed)} />
                    <div className="task-row-content">
                      <div className="task-row-heading">
                        <h2>{usesSupabase ? <a href={detailHref}>{title}</a> : title}</h2>
                        <a href={detailHref} className="task-detail" aria-label={title + ' 상세보기'}>
                          상세보기
                          <Icon name="chevronRight" />
                        </a>
                      </div>
                      {date ? <time dateTime={date}>{dateFormatter.format(new Date(date))}</time> : <small>날짜 미지정</small>}
                      {details && <p className="task-row-details">{details}</p>}
                    </div>
                    <div className="task-row-actions">
                      {!usesSupabase && !completed && (
                        <div className="task-progress-ring" role="progressbar"
                          aria-label={title + ' 진행률'} aria-valuemin={0} aria-valuemax={100}
                          aria-valuenow={progress}
                          style={{ backgroundImage: `conic-gradient(#bd6977 ${progress}%, #f4dce0 0)` }}>
                          <span>{progress}%</span>
                        </div>
                      )}
                      {!hideDeleteButtons && (
                        <button type="button" className="task-delete" aria-label={title + ' 삭제'}
                          disabled={isPending}
                          onClick={() => removeTask(id)}>
                          삭제
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="card task-registration-card" aria-labelledby="task-notes-title">
          <h2 id="task-notes-title" className="task-registration-heading">메모 및 비고</h2>
          <div className="task-registration-fields">
            <textarea
              className="task-registration-details"
              aria-labelledby="task-notes-title"
              rows={4}
              value={notes}
              onChange={(event) => setNotes(event.currentTarget.value)}
            />
            <div className="task-registration-actions task-notes-actions">
              <button type="button" className="task-delete" disabled={!notes && !savedNotes}
                onClick={deleteNotes}>
                삭제
              </button>
              <button type="button" className="more-button" disabled={!notes.trim() || notes === savedNotes}
                onClick={saveNotes}>
                저장
              </button>
            </div>
          </div>
        </section>
        {category?.id === 'projects' && (
          <dialog ref={registrationDialog} className="card task-registration-card task-registration-dialog"
            aria-labelledby="project-task-registration-title"
            onClose={(event) => event.currentTarget.querySelector('form')?.reset()}>
            <h2 id="project-task-registration-title" className="task-registration-heading">할 일 등록</h2>
            <TaskRegistrationForm category="projects"
              onCancel={() => registrationDialog.current?.close()}
              onRegistered={() => {
                refreshTaskLists()
                setSelectedStatus('전체')
                registrationDialog.current?.close()
              }} />
          </dialog>
        )}
      </main>
    </>
  )
}
