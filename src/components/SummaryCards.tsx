import type { DiaryEntry, Task } from '../data/home'
import { Icon } from './Icon'

const diaryDateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

function SummaryHeader({ section }: { section: 'tasks' | 'diary' }) {
  const title = section === 'tasks' ? '할 일 요약' : '최근 일기'

  return (
    <div className="summary-header">
      <div className="summary-title">
        <span className={`icon-box ${section}`}><Icon name={section} /></span>
        <h2 id={`${section}-title`}>{title}</h2>
      </div>
      {section === 'tasks' ? (
        <a href="?view=tasks" className="more-button more-button-tasks" aria-label={`${title} 더보기`}>
          더보기
        </a>
      ) : (
        <button type="button" className="more-button more-button-diary" aria-label={`${title} 더보기`}
          aria-disabled="true">
          더보기
        </button>
      )}
    </div>
  )
}

export function TasksCard({ tasks }: { tasks: readonly Task[] }) {
  const total = tasks.length
  const completed = tasks.filter((task) => task.completed).length
  const percentage = total === 0 ? 0 : Math.round(completed / total * 100)

  return (
    <section className="card summary-card" aria-labelledby="tasks-title">
      <SummaryHeader section="tasks" />
      <dl className="task-stats">
        <div><dt>전체 할 일</dt><dd>{total}<span>개</span></dd></div>
        <div><dt>완료한 할 일</dt><dd>{completed}<span>개</span></dd></div>
      </dl>
      <div className="progress-label">
        <label htmlFor="task-progress">진행률</label>
        <strong>{percentage}%</strong>
      </div>
      <progress id="task-progress" value={percentage} max={100} />
      {total === 0 && <p className="empty-message">등록된 할 일이 없어요.</p>}
    </section>
  )
}

export function DiaryCard({ entries }: { entries: readonly DiaryEntry[] }) {
  const recentEntries = [...entries]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 2)

  return (
    <section className="card summary-card" aria-labelledby="diary-title">
      <SummaryHeader section="diary" />
      {recentEntries.length === 0 ? (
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
