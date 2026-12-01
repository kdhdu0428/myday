import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { diaryEntries } from '../data/home'
import './BrowsePages.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

export function DiaryPage() {
  return (
    <>
      <Header activeMenu="diary" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box diary"><Icon name="diary" /></span>
          <h1>일기</h1>
        </div>
        <div className="card">
          <ul className="diary-list">
            {diaryEntries.map(({ id, title, date, body }) => (
              <li key={id}>
                <article className="diary-entry">
                  <div className="entry-heading">
                    <h2>{title}</h2>
                    <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>
                  </div>
                  <p>{body}</p>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  )
}
