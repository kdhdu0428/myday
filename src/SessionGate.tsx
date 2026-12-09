import { useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import App from './App.tsx'
import { taskCategories } from './data/home'
import { AuthUserContext } from './data/authUser'
import { setPrivateSession } from './data/privateSession'
import { supabase } from './data/supabase'
import { AuthPage } from './pages/AuthPage'
import { PasswordResetPage } from './pages/PasswordResetPage'
import { RecoveryCodePage } from './pages/RecoveryCodePage'
import { ChangeNicknamePage } from './pages/ChangeNicknamePage'
import { CalendarPage } from './pages/CalendarPage'
import { DiaryPage } from './pages/DiaryPage'
import { SharePage } from './pages/SharePage'
import { ShareGroupsPage } from './pages/ShareGroupsPage'
import { TaskListPage } from './pages/TaskListPage'
import { TaskRegistrationPage } from './pages/TaskRegistrationPage'
import { TaskRegistrationDetailsPage } from './pages/TaskRegistrationDetailsPage'

function getCurrentPage(params: URLSearchParams) {
  switch (params.get('view')) {
    case null:
    case 'login': return <AuthPage mode="login" />
    case 'signup': return <AuthPage mode="signup" />
    case 'recovery-code': return <RecoveryCodePage />
    case 'change-nickname': return <ChangeNicknamePage />
    case 'share': return <SharePage />
    case 'share-groups': return <ShareGroupsPage initialGroupId={params.get('group') ?? ''} />
    case 'tasks': return (
      <TaskListPage
        category={taskCategories.find(({ id }) => id === params.get('category'))}
        selectedDate={params.get('date')}
        onlyMyGroups={params.get('scope') === 'my-groups'}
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

export function SessionGate() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const latestSession = useRef(session)
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view')
  const isPasswordReset = view === 'reset-password'
  const isPublic = view === null || view === 'login' || view === 'signup' || isPasswordReset
  const needsLogin = session === null && !isPublic

  useEffect(() => {
    const listener = supabase?.auth.onAuthStateChange((_event, nextSession) => {
      latestSession.current = nextSession
      setPrivateSession(nextSession?.user.id)
      setSession(nextSession)
    })
    return () => listener?.data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session?.expires_at) return
    const timer = window.setTimeout(() => {
      if (latestSession.current !== session) return
      latestSession.current = null
      setPrivateSession(undefined)
      setSession(null)
    }, Math.max(0, session.expires_at * 1000 - Date.now()))
    return () => window.clearTimeout(timer)
  }, [session])

  useEffect(() => {
    if (needsLogin) window.location.replace('?view=login')
  }, [needsLogin])

  if (session === undefined || needsLogin) return <p role="status">로그인 상태를 확인하는 중입니다.</p>

  return (
    <AuthUserContext.Provider key={session?.user.id} value={session?.user ?? null}>
      {isPasswordReset ? <PasswordResetPage /> : getCurrentPage(params)}
    </AuthUserContext.Provider>
  )
}
