import { useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, type TaskCategory } from '../data/home'
import { inSharedTaskCategory, sharedTaskCategories, useSharedTasks } from '../data/sharedTasks'
import { getTaskPeriods, getTaskWeek, isDueInPeriod, taskListHref } from '../data/taskPeriods'
import {
  deleteTask, deleteTaskNotes, getDeletedTasks, getTaskList, getTaskNotes, restoreTask, saveTaskNotes,
} from '../data/taskList'
import {
  deleteStoredTodo, restoreStoredTodo, sortTodosByDueDate, toggleTodoCompletion,
  useDeletedTodos, useTodoMutation, useTodos,
} from '../data/todos'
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

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

export function TaskListPage({ category, selectedDate }: {
  category: TaskCategory | undefined
  selectedDate: string | null
}) {
  const categoryId = category?.id
  const datePeriod = categoryId === 'today' || categoryId === 'tomorrow' || categoryId === 'weekly'
    ? categoryId
    : undefined
  const usesSupabase = !categoryId || Boolean(datePeriod)
  const showsSharedTasks = usesSupabase || categoryId === 'shared' || categoryId === 'projects'
  const sharedQuery = useSharedTasks(showsSharedTasks, true)
  const todoQuery = useTodos(usesSupabase, { live: true })
  const { isPending, run } = useTodoMutation()
  const registrationDialog = useRef<HTMLDialogElement>(null)
  const [selectedStatus, setSelectedStatus] = useState<(typeof statuses)[number]>('전체')
  const [priorityPeriod, setPriorityPeriod] = useState<(typeof taskPeriods)[number]['id']>('today')
  const [hideDeleteButtons, setHideDeleteButtons] = useState(false)
  const [completionById, setCompletionById] = useState<Record<string, boolean>>({})
  const [remainingTasks, setRemainingTasks] = useState(() => usesSupabase ? [] : getTaskList(categoryId))
  const [deletedTasks, setDeletedTasks] = useState(() => usesSupabase ? [] : getDeletedTasks(categoryId))
  const [showDeletedTasks, setShowDeletedTasks] = useState(false)
  const [restoreFeedback, setRestoreFeedback] = useState<{ message: string; isError: boolean } | null>(null)
  const deletedTodoQuery = useDeletedTodos(usesSupabase && showDeletedTasks)
  const [savedNotes, setSavedNotes] = useState(getTaskNotes)
  const [notes, setNotes] = useState(savedNotes)
  const isPriority = category?.id === 'priority'
  const [personalPeriods] = useState(() => getTaskPeriods(new Date()))
  const weekAnchor = datePeriod === 'today' || datePeriod === 'tomorrow'
    ? personalPeriods[datePeriod][0]
    : selectedDate
  const period = datePeriod === 'weekly' ? getTaskWeek(weekAnchor, personalPeriods.today[0])
    : datePeriod ? personalPeriods[datePeriod]
    : isPriority ? periodDates[priorityPeriod] : undefined
  const isInSelectedPeriod = ({ date }: { date: string | null }) =>
    !period || isDueInPeriod(date, period)
  const storedDeletedTasks = deletedTodoQuery.status === 'ready'
    ? deletedTodoQuery.data.map(todo => ({ id: todo.id, title: todo.title, date: todo.due_date }))
    : []
  const visibleDeletedTasks = (usesSupabase ? storedDeletedTasks : deletedTasks).filter((task) =>
    isInSelectedPeriod(task) && (categoryId !== 'projects' || ('category' in task && task.category === 'projects')),
  )
  const isDeletedLoading = usesSupabase && showDeletedTasks && deletedTodoQuery.status === 'loading'
  const deletedLoadError = usesSupabase && deletedTodoQuery.status === 'error' ? deletedTodoQuery.message : null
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
  const tasks = (usesSupabase ? storedTasks : localTasks).filter((task) =>
    isInSelectedPeriod(task) && (categoryId !== 'projects' || ('category' in task && task.category === 'projects')),
  )
  const sharedRows = sharedQuery.status === 'ready'
    ? sharedQuery.rows.filter(({ date }) => isInSelectedPeriod({ date }) &&
        (period || !selectedDate || date === selectedDate))
    : []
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
    if (usesSupabase) {
      if (isPending) return
      setRestoreFeedback(null)
      void run(async () => {
        const restored = await restoreStoredTodo(id)
        deletedTodoQuery.updateData(rows => rows.filter(row => row.id !== id))
        todoQuery.updateData(
          rows => sortTodosByDueDate([...rows.filter(row => row.id !== id), restored]),
          [restored],
        )
        setRestoreFeedback({ message: '할 일을 복원했습니다.', isError: false })
      }, message => setRestoreFeedback({ message, isError: true }))
      return
    }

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
                <a key={id}
                  href={`${taskListHref}&category=${id}${id === 'weekly' && weekAnchor ? `&date=${encodeURIComponent(weekAnchor)}` : ''}`}
                  className="more-button"
                  aria-current={datePeriod === id ? 'page' : undefined}>
                  {id === 'today' ? '오늘' : label}
                </a>
              ))}
            </nav>
          )}
        </div>

        {categoryId !== 'shared' && <dl className="task-overview" data-task-category={category?.id}>
          {statuses.map((status, index) => (
            <div className="card" key={status}>
              <dt>{status}</dt>
              <dd>{isLoading || loadError ? '–' : <>{counts[index]}<span>개</span></>}</dd>
            </div>
          ))}
        </dl>}

        {categoryId !== 'shared' && <section className="card" aria-label={showDeletedTasks ? '삭제한 할 일' : '등록된 할 일'}
          aria-busy={showDeletedTasks ? isDeletedLoading : isLoading}>
          <div className="task-list-toolbar">
            <div className="task-filters" role="group" aria-label="완료 상태 필터" hidden={showDeletedTasks}>
              {statuses.map((status) => (
                <button type="button" key={status} aria-pressed={selectedStatus === status}
                  onClick={() => setSelectedStatus(status)}>
                  {status}
                </button>
              ))}
            </div>
            <button type="button" className="task-delete-toggle" hidden={showDeletedTasks}
              onClick={() => setHideDeleteButtons((hidden) => !hidden)}>
              {hideDeleteButtons ? '삭제' : '버튼 숨기기'}
            </button>
            <button type="button" className="task-restore-toggle"
              aria-expanded={showDeletedTasks} aria-controls="deleted-task-list"
              onClick={() => {
                setRestoreFeedback(null)
                setShowDeletedTasks(visible => !visible)
              }}>
              {showDeletedTasks ? '할 일 목록으로' : '삭제 항목 복원'}
            </button>
          </div>

          <div id="deleted-task-list" className="task-deleted-panel" hidden={!showDeletedTasks} aria-busy={isDeletedLoading}>
            <h2>삭제한 할 일</h2>
            {restoreFeedback && <p role={restoreFeedback.isError ? 'alert' : 'status'}>{restoreFeedback.message}</p>}
            {isDeletedLoading ? (
              <p role="status">삭제한 할 일을 불러오는 중이에요.</p>
            ) : deletedLoadError ? (
              <p role="alert">{deletedLoadError}</p>
            ) : visibleDeletedTasks.length === 0 ? (
              <p role="status">복원할 할 일이 없어요.</p>
            ) : (
              <ul className="task-list">
                {visibleDeletedTasks.map(({ id, title, date }) => (
                  <li className="task-deleted-row" key={id}>
                    <div>
                      <h3>{title}</h3>
                      {date ? <time dateTime={date}>{dateFormatter.format(new Date(date))}</time> : <small>날짜 미지정</small>}
                    </div>
                    <button type="button" className="more-button" aria-label={title + ' 복원'}
                      disabled={isPending}
                      onClick={() => recoverTask(id)}>
                      복원
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!showDeletedTasks && (isLoading || loadError || visibleTasks.length === 0 ? (
            <div className="task-empty">
              <span className="icon-box tasks"><Icon name="tasks" /></span>
              {loadError ? <p role="alert">{loadError}</p> : (
                <p role="status">{isLoading ? '할 일을 불러오는 중이에요.' :
                  tasks.length === 0 ? (datePeriod ? '선택한 기간에 할 일이 없어요.' : '등록된 할 일이 없어요.') :
                  `${selectedStatus} 항목이 없어요.`}</p>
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
          ))}
        </section>}

        {showsSharedTasks && !showDeletedTasks && (
          <section className="card task-registration-card" aria-labelledby="shared-tasks-title"
            aria-busy={sharedQuery.status === 'loading'}>
            <h2 id="shared-tasks-title" className="task-registration-heading">공유 업무</h2>
            <div className="task-registration-fields">
              {sharedQuery.status === 'loading' && <p role="status">공유 업무를 불러오는 중이에요.</p>}
              {sharedQuery.status === 'error' && <p role="alert">{sharedQuery.message}</p>}
              {sharedQuery.status === 'ready' && (['shared', 'projects'] as const)
                .filter((id) => categoryId !== 'projects' || id === 'projects')
                .map((id) => {
                  const rows = sharedRows.filter((row) => inSharedTaskCategory(row, id))
                  return (
                    <section key={id} aria-labelledby={`task-list-shared-${id}`}>
                      <h3 id={`task-list-shared-${id}`}>{sharedTaskCategories[id].label}</h3>
                      {rows.length === 0 ? <p>표시할 업무가 없어요.</p> : (
                        <ul className="task-list">
                          {rows.map(({ id, title, date, content, notes }) => (
                            <li key={id} className="task-deleted-row">
                              <div>
                                <h4>{title}</h4>
                                {date ? <time dateTime={date}>{dateFormatter.format(new Date(date))}</time> : <small>날짜 미지정</small>}
                                {content && <p className="task-row-details">{content}</p>}
                                {notes && <p className="task-row-details">비고 {notes}</p>}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )
                })}
            </div>
          </section>
        )}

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
