import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, taskCategories } from '../data/home'
import './BrowsePages.css'
import './TaskRegistrationPage.css'
import './TaskRegistrationDetailsPage.css'
import './SharePage.css'

const shareCards = taskCategories.filter((category) => category.id === 'shared' || category.id === 'projects')

const samples = {
  shared: { title: '주간 업무 회의', details: '이번 주 일정과 담당 업무를 함께 확인합니다.' },
  projects: { title: '서비스 화면 개선', details: '화면 초안 검토를 마쳤습니다. 다음 회의에서 수정 사항을 확인합니다.' },
}

export function SharePage() {
  return (
    <>
      <Header activeMenu="share" />
      <main className="shell dashboard browse-page">
        <div className="share-page-heading">
          <div className="summary-title">
            <span className="icon-box diary"><Icon name="users" /></span>
            <h1>공유</h1>
          </div>
          <a className="summary-title more-button share-calendar-link" href="?view=shared-calendar">
            <Icon name="calendar" />
            공유캘린더
          </a>
        </div>

        <div className="task-group-grid">
          {shareCards.map(({ id, title, tone }) => (
            <section key={id} className="card task-registration-card share-card" data-tone={tone} aria-labelledby={`share-${id}`}>
              <div className="task-registration-heading share-card-heading">
                <h2 id={`share-${id}`}>{title}</h2>
                <button className="share-card-add-icon" type="button" aria-label={`${title} 항목 추가`} disabled>
                  <Icon name="plus" />
                </button>
              </div>
              <div className="task-registration-fields share-card-fields">
                <label>
                  제목
                  <input type="text" defaultValue={samples[id].title} />
                </label>
                <label>
                  날짜
                  <input type="date" defaultValue={sampleDate} />
                </label>
                <label>
                  상세내용
                  <textarea rows={4} defaultValue={samples[id].details} />
                </label>
                <button className="task-group-add" type="button" aria-label={`${title} 항목 추가`} disabled>
                  <Icon name="plus" /> 항목 추가
                </button>
              </div>
            </section>
          ))}

          <section className="card task-registration-card share-card share-notes" data-tone="yellow" aria-labelledby="share-notes">
            <div className="task-registration-heading share-card-heading">
              <h2 id="share-notes">비고</h2>
            </div>
            <div className="task-registration-fields share-card-fields">
              <textarea rows={4} aria-labelledby="share-notes" defaultValue="회의 전에 검토할 자료를 정리합니다." />
            </div>
          </section>
        </div>
      </main>
    </>
  )
}
