import { useState } from 'react'
import { Header } from './components/Header'
import { HomeGroupsPanel } from './components/HomeGroupsAndMap'
import { HomeMapPanel } from './components/HomeMapPanel'
import { DiaryCard, TasksCard } from './components/SummaryCards'
import { TaskCategoryCards } from './components/TaskCategoryCards'
import { WeatherCard } from './components/WeatherCard'
import { useCompletedDiaries } from './data/diaryEntries'
import { inSharedTaskCategory, useImportantSharedTasks, useSharedTasks } from './data/sharedTasks'
import { getTaskPeriods, isDueInPeriod } from './data/taskPeriods'
import { useTodos } from './data/todos'
import './App.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

function App() {
  const query = useTodos(true, { live: true })
  const importantTodoQuery = useTodos(true, { live: true, importantOnly: true })
  const diaries = useCompletedDiaries()
  const sharedQuery = useSharedTasks(true, true)
  const importantSharedQuery = useImportantSharedTasks(true)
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

  const priority = importantTodoQuery.status === 'ready' && importantSharedQuery.status === 'ready'
    ? importantTodoQuery.data.length + importantSharedQuery.rows.length
    : undefined
  const priorityError = importantTodoQuery.status === 'error' ? importantTodoQuery.message
    : importantSharedQuery.status === 'error' ? importantSharedQuery.message : undefined
  const priorityStatus = priorityError ? 'error'
    : priority === undefined ? 'loading' : 'ready'

  return (
    <>
      <Header />
      <main className="shell dashboard">
        <div className="overview">
          <section className="day-card" aria-labelledby="day-title">
            <div className="home-intro">
              <time dateTime={today}>{dateFormatter.format(new Date(today))}</time>
              <h1 id="day-title">오늘의 하루</h1>
            </div>
          </section>
          <WeatherCard />
        </div>
        <TaskCategoryCards counts={{ ...personalCounts, ...sharedCounts, priority }}
          sharedStatus={sharedQuery.status} priorityStatus={priorityStatus}
          priorityError={priorityError} />
        <div className="summaries">
          <HomeMapPanel />
          <TasksCard
            total={todos?.length ?? 0}
            completed={todos?.filter(todo => todo.is_completed).length ?? 0}
            isLoading={query.status === 'loading'}
            error={query.status === 'error' ? query.message : undefined}
          />
        </div>
        <div className="home-groups-diary">
          <DiaryCard entries={diaries?.map(entry => ({
            id: entry.id,
            date: entry.date,
            title: '일기',
            body: entry.emotion_diary || entry.gratitude_diary || '',
          })) ?? []} isLoading={diaries === undefined} hasError={diaries === null} />
          <HomeGroupsPanel />
        </div>
      </main>
    </>
  )
}

export default App
