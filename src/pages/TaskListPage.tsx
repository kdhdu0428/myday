import { useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import type { TaskListItem } from '../data/taskList'
import './TaskListPage.css'

const statuses = ['전체', '미완료', '완료'] as const
const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
})

export function TaskListPage({ tasks: initialTasks }: { tasks: readonly TaskListItem[] }) {
  const [selectedStatus, setSelectedStatus] = useState<(typeof statuses)[number]>('전체')
  const [completionById, setCompletionById] = useState<Record<string, boolean>>({})
  const tasks = initialTasks.map((task) => ({
    ...task,
    completed: completionById[task.id] ?? task.completed,
    progress: task.completed ? 0 : task.progress,
  }))
  const completedCount = tasks.filter((task) => task.completed).length
  const counts = [tasks.length, tasks.length - completedCount, completedCount]
  const visibleTasks = selectedStatus === '전체'
    ? tasks
    : tasks.filter((task) => task.completed === (selectedStatus === '완료'))

  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard task-page">
        <div className="task-page-heading">
          <div className="summary-title">
            <span className="icon-box pink"><Icon name="tasks" /></span>
            <h1>할 일 목록</h1>
          </div>
          <button type="button" className="more-button task-add" disabled>
            <Icon name="plus" />
            할 일 등록
          </button>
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
          <div className="task-filters" role="group" aria-label="완료 상태 필터">
            {statuses.map((status) => (
              <button type="button" key={status} aria-pressed={selectedStatus === status}
                onClick={() => setSelectedStatus(status)}>
                {status}
              </button>
            ))}
          </div>

          {visibleTasks.length === 0 ? (
            <div className="task-empty">
              <span className="icon-box tasks"><Icon name="tasks" /></span>
              <p>{tasks.length === 0 ? '등록된 할 일이 없어요.' : `${selectedStatus} 항목이 없어요.`}</p>
            </div>
          ) : (
            <ul className="task-list">
              {visibleTasks.map(({ id, title, date, completed, progress }) => (
                <li className={completed ? 'task-row task-row-completed' : 'task-row'} key={id}>
                  <input type="checkbox" checked={completed} aria-label={title + ' 완료 여부'}
                    onChange={(event) => {
                      const checked = event.currentTarget.checked
                      setCompletionById((previous) => ({ ...previous, [id]: checked }))
                    }} />
                  <div className="task-row-content">
                    <h2>{title}</h2>
                    <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>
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
                    <button type="button" className="task-detail" aria-label={title + ' 상세 보기'} disabled>
                      <Icon name="chevronRight" />
                    </button>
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
