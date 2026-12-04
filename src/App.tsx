import { useState } from 'react'
import { Header } from './components/Header'
import { Icon } from './components/Icon'
import { DiaryCard, TasksCard } from './components/SummaryCards'
import { TaskCategoryCards } from './components/TaskCategoryCards'
import { sampleWeather, weatherIcons } from './data/home'
import { useCompletedDiaries } from './data/diaryEntries'
import { inSharedTaskCategory, useSharedTasks } from './data/sharedTasks'
import { getTaskPeriods, isDueInPeriod } from './data/taskPeriods'
import { useTodos } from './data/todos'
import './App.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

function App() {
  const weatherIcon = weatherIcons[sampleWeather.condition]
  const query = useTodos(true)
  const diaries = useCompletedDiaries()
  const sharedQuery = useSharedTasks(true, true)
  const todos = query.status === 'ready' ? query.data : null
  const [periods] = useState(() => getTaskPeriods(new Date()))
  const [today] = periods.today
  const personalCounts = todos ? {
    today: todos.filter(todo => isDueInPeriod(todo.due_date, periods.today)).length,
    tomorrow: todos.filter(todo => isDueInPeriod(todo.due_date, periods.tomorrow)).length,
    weekly: todos.filter(todo => isDueInPeriod(todo.due_date, periods.weekly)).length,
  } : {}
  const sharedCounts = sharedQuery.status === 'ready' ? {
    shared: sharedQuery.rows.filter(row => inSharedTaskCategory(row, 'shared')).length,
    projects: sharedQuery.rows.filter(row => inSharedTaskCategory(row, 'projects')).length,
  } : {}

  return (
    <>
      <Header />
      <main className="shell dashboard">
        <div className="overview">
          <section className="day-card" aria-labelledby="day-title">
            <div className="home-intro">
              <time dateTime={today}>{dateFormatter.format(new Date(today))}</time>
              <h1 id="day-title">오늘의 하루</h1>
              <div className="home-actions">
                <a href="?view=task-register">＋ 할 일 추가</a>
                <a href="?view=diary">일기 쓰기</a>
              </div>
            </div>
          </section>
          <section className="card weather-card" aria-labelledby="weather-title">
            <div>
              <h2 id="weather-title">오늘의 날씨</h2>
              <div className="weather-reading">
                <p className="temperature">{sampleWeather.temperature}°C</p>
                <p className="weather-condition">{sampleWeather.condition}</p>
              </div>
              <small>예시 날씨</small>
            </div>
            <span className="weather-icon" data-icon={weatherIcon}><Icon name={weatherIcon} /></span>
          </section>
        </div>
        <div className="summaries">
          <TasksCard
            total={todos?.length ?? 0}
            completed={todos?.filter(todo => todo.is_completed).length ?? 0}
            isLoading={query.status === 'loading'}
            error={query.status === 'error' ? query.message : undefined}
          />
          <DiaryCard entries={diaries?.map(entry => ({
            id: entry.id,
            date: entry.date,
            title: '일기',
            body: entry.emotion_diary || entry.gratitude_diary || '',
          })) ?? []} isLoading={diaries === undefined} hasError={diaries === null} />
        </div>
        <TaskCategoryCards counts={{ ...personalCounts, ...sharedCounts }}
          sharedStatus={sharedQuery.status} />
      </main>
    </>
  )
}

export default App
