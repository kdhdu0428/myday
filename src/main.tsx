import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { CalendarPage } from './pages/CalendarPage'
import { DiaryPage } from './pages/DiaryPage'
import { TaskListPage } from './pages/TaskListPage'
import { TaskRegistrationPage } from './pages/TaskRegistrationPage'

function getCurrentPage() {
  switch (new URLSearchParams(window.location.search).get('view')) {
    case 'tasks': return <TaskListPage />
    case 'task-register': return <TaskRegistrationPage />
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
