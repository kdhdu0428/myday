import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CalendarPage } from './pages/CalendarPage'
import { DiaryPage } from './pages/DiaryPage'
import { TaskListPage } from './pages/TaskListPage'
import { sampleTasks } from './data/taskList'

function getCurrentPage() {
  switch (new URLSearchParams(window.location.search).get('view')) {
    case 'tasks': return <TaskListPage tasks={sampleTasks} />
    case 'diary': return <DiaryPage />
    case 'calendar': return <CalendarPage />
    default: return <App />
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {getCurrentPage()}
  </StrictMode>,
)
