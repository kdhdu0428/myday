import { taskCategories } from '../data/home'
import { Icon } from './Icon'
import './TaskCategoryCards.css'

export function TaskCategoryCards() {
  return (
    <section className="task-categories" aria-labelledby="task-categories-title">
      <h2 id="task-categories-title">분류별 할 일</h2>
      <div className="task-category-grid">
        {taskCategories.map(({ id, title, count, icon, tone }) => (
          <a
            key={id}
            href={`?view=tasks&category=${id}`}
            className="card task-category-card"
            data-tone={tone}
          >
            <span className="icon-box"><Icon name={icon} /></span>
            <span className="task-category-title">{title}</span>
            <span className="task-category-count">{count}<span>개</span></span>
          </a>
        ))}
      </div>
    </section>
  )
}
