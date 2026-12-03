import { useState } from 'react'
import { Header } from './components/Header'
import { Icon } from './components/Icon'
import { DiaryCard, TasksCard } from './components/SummaryCards'
import { TaskCategoryCards } from './components/TaskCategoryCards'
import { diaryEntries, sampleWeather, weatherIcons } from './data/home'
import { useTodos } from './data/todos'
import './App.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

function App() {
  const weatherIcon = weatherIcons[sampleWeather.condition]
  const query = useTodos(true)
  const todos = query.status === 'ready' ? query.data : null
  const [now] = useState(() => new Date())
  const localDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const dateAtOffset = (days: number) => {
    const date = new Date(localDate)
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
  }
  const today = dateAtOffset(0)
  const tomorrow = dateAtOffset(1)
  const weekStart = dateAtOffset(-localDate.getUTCDay())
  const weekEnd = dateAtOffset(6 - localDate.getUTCDay())
  const counts = todos ? {
    today: todos.filter(todo => todo.due_date === today).length,
    tomorrow: todos.filter(todo => todo.due_date === tomorrow).length,
    weekly: todos.filter(todo => todo.due_date && todo.due_date >= weekStart && todo.due_date <= weekEnd).length,
  } : {}

  return (
    <>
      <Header />
      <main className="shell dashboard">
        <div className="overview">
          <section className="card day-card" aria-labelledby="day-title">
            <span className="icon-box pink"><Icon name="calendar" /></span>
            <div className="day-heading">
              <h1 id="day-title">오늘의 하루</h1>
              <time dateTime={today}>{dateFormatter.format(localDate)}</time>
            </div>
          </section>
          <section className="card weather-card" aria-labelledby="weather-title">
            <div>
              <h2 id="weather-title">오늘의 날씨</h2>
              <div className="weather-reading">
                <p className="temperature">{sampleWeather.temperature}°C</p>
                <p className="weather-condition">{sampleWeather.condition}</p>
              </div>
            </div>
            <span className="weather-icon" data-icon={weatherIcon}><Icon name={weatherIcon} /></span>
          </section>
        </div>
        <TaskCategoryCards counts={counts} />
        <div className="summaries">
          <TasksCard
            total={todos?.length ?? 0}
            completed={todos?.filter(todo => todo.is_completed).length ?? 0}
            isLoading={query.status === 'loading'}
            error={query.status === 'error' ? query.message : undefined}
          />
          <DiaryCard entries={diaryEntries} />
        </div>
      </main>
    </>
  )
}

export default App
