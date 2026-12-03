import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { taskCategories } from './data/home'
import { CalendarPage } from './pages/CalendarPage'
import { DiaryPage } from './pages/DiaryPage'
import { SharePage } from './pages/SharePage'
import { TaskListPage } from './pages/TaskListPage'
import { TaskRegistrationPage } from './pages/TaskRegistrationPage'
import { TaskRegistrationDetailsPage } from './pages/TaskRegistrationDetailsPage'

function getCurrentPage() {
  const params = new URLSearchParams(window.location.search)
  switch (params.get('view')) {
    case 'share': return <SharePage />
    case 'tasks': return (
      <TaskListPage
        category={taskCategories.find(({ id }) => id === params.get('category'))}
        selectedDate={params.get('date')}
      />
    )
    case 'task-register':
      if (params.get('step') === '3') return <SharePage />
      return params.get('step') === '2'
        ? <TaskRegistrationDetailsPage todoId={params.get('id')} />
        : <TaskRegistrationPage />
    case 'diary': return <DiaryPage />
    case 'calendar': return <CalendarPage />
    case 'shared-calendar': return <CalendarPage shared />
    default: return <App />
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {getCurrentPage()}
  </StrictMode>,
)
