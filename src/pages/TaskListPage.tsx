import { useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { deleteTask, getDeletedTasks, getTaskList, restoreTask } from '../data/taskList'
import './TaskListPage.css'

const statuses = ['전체', '미완료', '완료'] as const
const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

export function TaskListPage() {
  const [selectedStatus, setSelectedStatus] = useState<(typeof statuses)[number]>('전체')
  const [hideDeleteButtons, setHideDeleteButtons] = useState(false)
  const [completionById, setCompletionById] = useState<Record<string, boolean>>({})
  const [remainingTasks, setRemainingTasks] = useState(getTaskList)
  const [deletedTasks, setDeletedTasks] = useState(getDeletedTasks)
  const [showDeletedTasks, setShowDeletedTasks] = useState(false)
  const tasks = remainingTasks.map((task) => ({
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
    setRemainingTasks(getTaskList())
    setDeletedTasks(getDeletedTasks())
  }

  function removeTask(id: string) {
    deleteTask(id)
    refreshTaskLists()
  }

  function recoverTask(id: string) {
    restoreTask(id)
    refreshTaskLists()
  }

  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard task-page">
        <div className="task-page-heading">
          <div className="summary-title">
            <span className="icon-box pink"><Icon name="tasks" /></span>
            <h1>할 일 목록</h1>
          </div>
          <a href="?view=task-register" className="more-button task-add">
            <Icon name="plus" />
            할 일 등록
          </a>
        </div>

        <dl className="task-overview">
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
              {hideDeleteButtons ? '삭제 버튼 보이기' : '삭제 버튼 숨기기'}
            </button>
          </div>

          <div id="deleted-task-list" className="task-deleted-panel" hidden={!showDeletedTasks}>
            <h2>삭제한 할 일</h2>
            {deletedTasks.length === 0 ? (
              <p>복원할 할 일이 없어요.</p>
            ) : (
              <ul className="task-list">
                {deletedTasks.map(({ id, title, date }) => (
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
      </main>
    </>
  )
}
