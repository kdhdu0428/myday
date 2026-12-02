import { useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, type TaskCategory } from '../data/home'
import {
  deleteTask, deleteTaskNotes, getDeletedTasks, getTaskList, getTaskNotes, restoreTask, saveTaskNotes,
} from '../data/taskList'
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

export function TaskListPage({ category }: { category: TaskCategory | undefined }) {
  const registrationDialog = useRef<HTMLDialogElement>(null)
  const [selectedStatus, setSelectedStatus] = useState<(typeof statuses)[number]>('전체')
  const [priorityPeriod, setPriorityPeriod] = useState<(typeof taskPeriods)[number]['id']>('today')
  const [hideDeleteButtons, setHideDeleteButtons] = useState(false)
  const [completionById, setCompletionById] = useState<Record<string, boolean>>({})
  const [remainingTasks, setRemainingTasks] = useState(() => getTaskList(category?.id))
  const [deletedTasks, setDeletedTasks] = useState(() => getDeletedTasks(category?.id))
  const [showDeletedTasks, setShowDeletedTasks] = useState(false)
  const [savedNotes, setSavedNotes] = useState(getTaskNotes)
  const [notes, setNotes] = useState(savedNotes)
  const isPriority = category?.id === 'priority'
  const [periodStart, periodEnd] = periodDates[priorityPeriod]
  const isInSelectedPeriod = ({ date }: { date: string }) =>
    !isPriority || (date >= periodStart && date <= periodEnd)
  const visibleDeletedTasks = deletedTasks.filter(isInSelectedPeriod)
  const tasks = remainingTasks.filter(isInSelectedPeriod).map((task) => ({
    ...task,
    completed: completionById[task.id] ?? task.completed,
    progress: task.completed ? 0 : task.progress,
  }))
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
    deleteTask(id)
    refreshTaskLists()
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
              <dd>{counts[index]}<span>개</span></dd>
            </div>
          ))}
        </dl>

        <section className="card" aria-label="등록된 할 일">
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

          {visibleTasks.length === 0 ? (
            <div className="task-empty">
              <span className="icon-box tasks"><Icon name="tasks" /></span>
              <p>{tasks.length === 0 ? '등록된 할 일이 없어요.' : `${selectedStatus} 항목이 없어요.`}</p>
            </div>
          ) : (
            <ul className="task-list">
              {visibleTasks.map(({ id, title, date, details, completed, progress }) => (
                <li className={completed ? 'task-row task-row-completed' : 'task-row'} key={id}>
                  <input type="checkbox" checked={completed} aria-label={title + ' 완료 여부'}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked
                      setCompletionById((previous) => ({ ...previous, [id]: checked }))
                    }} />
                  <div className="task-row-content">
                    <div className="task-row-heading">
                      <h2>{title}</h2>
                      <a href="?view=task-register&step=2" className="task-detail" aria-label={title + ' 상세보기'}>
                        상세보기
                        <Icon name="chevronRight" />
                      </a>
                    </div>
                    <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>
                    {details && <p className="task-row-details">{details}</p>}
                  </div>
                  <div className="task-row-actions">
                    {!completed && (
                      <div className="task-progress-ring" role="progressbar"
                        aria-label={title + ' 진행률'} aria-valuemin={0} aria-valuemax={100}
                        aria-valuenow={progress}
                        style={{ backgroundImage: `conic-gradient(#bd6977 ${progress}%, #f4dce0 0)` }}>
                        <span>{progress}%</span>
                      </div>
                    )}
                    {!hideDeleteButtons && (
                      <button type="button" className="task-delete" aria-label={title + ' 삭제'}
                        onClick={() => removeTask(id)}>
                        삭제
                      </button>
                    )}
                  </div>
                </li>
              ))}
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
