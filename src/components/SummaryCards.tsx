import type { DiaryEntry } from '../data/home'
import { taskListHref } from '../data/taskPeriods'
import { Icon } from './Icon'

const diaryDateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

function SummaryHeader({ section }: { section: 'tasks' | 'diary' }) {
  const title = section === 'tasks' ? '할 일 요약' : '최근 일기'
  const href = section === 'tasks' ? taskListHref : '?view=diary'

  return (
    <div className="summary-header">
      <div className={`summary-title summary-title-${section}`}>
        <span className={`icon-box ${section}`}><Icon name={section} /></span>
        <h2 id={`${section}-title`}>
          {section === 'tasks' ? <a className="task-summary-link" href={href}>{title}</a> : title}
        </h2>
        {section === 'diary' && <a className="home-action" href={href}>일기 쓰기</a>}
      </div>
      <a href={href} className={`more-button more-button-${section}`} aria-label={`${title} 더보기`}>
        더보기
      </a>
    </div>
  )
}

export function TasksCard({ total, completed, isLoading, error }: {
  total: number
  completed: number
  isLoading: boolean
  error?: string
}) {
  const percentage = total === 0 ? 0 : Math.round(completed / total * 100)

  return (
    <section className="card summary-card" aria-labelledby="tasks-title" aria-busy={isLoading}>
      <SummaryHeader section="tasks" />
      <dl className="task-stats">
        <div><dt>전체 할 일</dt><dd>{isLoading || error ? '—' : <>{total}<span>개</span></>}</dd></div>
        <div><dt>완료한 할 일</dt><dd>{isLoading || error ? '—' : <>{completed}<span>개</span></>}</dd></div>
      </dl>
      <div className="progress-label">
        <label htmlFor="task-progress">진행률</label>
        <strong>{isLoading || error ? '—' : `${percentage}%`}</strong>
      </div>
      <progress id="task-progress" value={isLoading || error ? undefined : percentage} max={100} />
      {isLoading && <p className="empty-message" role="status">할 일을 불러오는 중이에요.</p>}
      {error && <p className="empty-message" role="alert">{error}</p>}
      {!isLoading && !error && total === 0 && <p className="empty-message">등록된 할 일이 없어요.</p>}
    </section>
  )
}

export function DiaryCard({ entries, isLoading, hasError }: {
  entries: readonly DiaryEntry[]
  isLoading: boolean
  hasError: boolean
}) {
  const recentEntries = [...entries]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 2)

  return (
    <section className="card summary-card" aria-labelledby="diary-title">
      <SummaryHeader section="diary" />
      {isLoading ? (
        <p className="empty-message" role="status">일기를 불러오는 중이에요.</p>
      ) : hasError ? (
        <p className="empty-message" role="alert">일기를 불러오지 못했어요.</p>
      ) : recentEntries.length === 0 ? (
        <p className="empty-message">아직 작성한 일기가 없어요.</p>
      ) : (
        <ul className="diary-list">
          {recentEntries.map((entry) => (
            <li key={entry.id}>
              <article className="diary-entry">
                <div className="entry-heading">
                  <h3>{entry.title}</h3>
                  <time dateTime={entry.date}>{diaryDateFormatter.format(new Date(entry.date))}</time>
                </div>
                <p>{entry.body}</p>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
