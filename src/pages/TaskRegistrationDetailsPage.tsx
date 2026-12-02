import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { taskGroups } from '../data/taskCategorySamples'
import './BrowsePages.css'
import './TaskRegistrationPage.css'
import './TaskRegistrationDetailsPage.css'

export function TaskRegistrationDetailsPage() {
  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box pink"><Icon name="tasks" /></span>
          <h1>할 일 등록</h1>
        </div>

        <div className="task-group-grid">
          {taskGroups.map(({ id, title, items }) => (
            <section key={id} className={`card task-registration-card task-group task-group--${id}`} aria-labelledby={`task-group-${id}`}>
              <h2 id={`task-group-${id}`} className="task-registration-heading">{title}</h2>
              <div className="task-registration-fields task-group-fields">
                {items.map((item, index) => (
                  <div key={item} className="task-group-row">
                    <input type="text" defaultValue={item} aria-label={`${title} ${index + 1}번 항목`} />
                    <button type="button" className="task-group-remove" aria-label={`${title} ${index + 1}번 항목 제거`} disabled>
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                ))}
                <button type="button" className="task-group-add" aria-label={`${title} 항목 추가`} disabled>
                  <Icon name="plus" /> 항목 추가
                </button>
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  )
}
