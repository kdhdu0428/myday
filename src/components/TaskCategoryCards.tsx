import { taskCategories, type TaskCategory } from '../data/home'
import { Icon } from './Icon'
import './TaskCategoryCards.css'

export function TaskCategoryCards({ counts, sharedStatus, priorityStatus, priorityError }: {
  counts: Partial<Record<TaskCategory['id'], number>>
  sharedStatus: 'loading' | 'error' | 'ready'
  priorityStatus: 'loading' | 'error' | 'ready'
  priorityError?: string
}) {
  return (
    <section className="task-categories" aria-labelledby="task-categories-title">
      <div className="task-categories-heading">
        <h2 id="task-categories-title">분류별 할 일</h2>
        <a className="home-action" href="?view=task-register">＋ 할 일 추가</a>
      </div>
      <div className="task-category-grid">
        {taskCategories.map(({ id, title, icon, tone }) => (
          <a
            key={id}
            href={`?view=tasks&category=${id}`}
            className="card task-category-card"
            data-tone={tone}
          >
            <span className="icon-box"><Icon name={icon} /></span>
            <span className="task-category-title">{title}</span>
            <span className="task-category-count" aria-label={counts[id] === undefined ? '집계 없음' : undefined}>
              {counts[id] === undefined ? '—' : <>{counts[id]}<span>개</span></>}
            </span>
            {(id === 'shared' || id === 'projects') && sharedStatus !== 'ready' && (
              <small role={sharedStatus === 'error' ? 'alert' : 'status'}>
                {sharedStatus === 'loading' ? '불러오는 중' : '불러오지 못했습니다.'}
              </small>
            )}
            {id === 'priority' && priorityStatus !== 'ready' && (
              <small role={priorityStatus === 'error' ? 'alert' : 'status'}>
                {priorityStatus === 'loading' ? '불러오는 중' : priorityError ?? '불러오지 못했습니다.'}
              </small>
            )}
          </a>
        ))}
      </div>
    </section>
  )
}
