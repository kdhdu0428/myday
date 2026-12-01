import { useState } from 'react'
import { taskCategories } from '../data/home'
import { Icon } from './Icon'
import './TaskCategoryCards.css'

type CategoryId = (typeof taskCategories)[number]['id']

export function TaskCategoryCards() {
  const [selectedId, setSelectedId] = useState<CategoryId>('today')

  return (
    <section className="task-categories" aria-labelledby="task-categories-title">
      <h2 id="task-categories-title">분류별 할 일</h2>
      <div className="task-category-grid">
        {taskCategories.map(({ id, title, count, icon, tone }) => (
          <button
            key={id}
            type="button"
            className="card task-category-card"
            data-tone={tone}
            aria-pressed={selectedId === id}
            onClick={() => setSelectedId(id)}
          >
            <span className="icon-box"><Icon name={icon} /></span>
            <span className="task-category-title">{title}</span>
            <span className="task-category-count">{count}<span>개</span></span>
          </button>
        ))}
      </div>
    </section>
  )
}
