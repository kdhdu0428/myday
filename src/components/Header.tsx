import { useContext, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Icon } from './Icon'
import { AuthUserContext } from '../data/authUser'
import { supabase } from '../data/supabase'
import { taskListHref } from '../data/taskPeriods'
import './Header.css'

const menus = [
  { label: '홈', view: 'home', icon: 'home' },
  { label: '공유', view: 'share', icon: 'users' },
  { label: '할 일', view: 'tasks', icon: 'tasks' },
  { label: '일기', view: 'diary', icon: 'diary' },
  { label: '캘린더', view: 'calendar', icon: 'calendar' },
] as const

type Menu = (typeof menus)[number]['view']

function UserMenu({ user }: { user: User }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [error, setError] = useState('')
  const displayName = user.user_metadata.display_name
  const nickname = (typeof displayName === 'string' && displayName.trim()) || '사용자'

  async function signOut() {
    if (isSigningOut) return
    setError('')
    setIsSigningOut(true)
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' })
      if (result && !result.error) {
        window.location.replace('?view=login')
        return
      }
    } catch {
      // Keep the menu available so the user can retry.
    }
    setError('로그아웃하지 못했습니다. 다시 시도해 주세요.')
    setIsSigningOut(false)
  }

  return (
    <details className="header-user">
      <summary className="menu-item">
        <span>{nickname}</span>
      </summary>
      <div className="card header-user-panel">
        <strong>{nickname}</strong>
        <p>{user.email}</p>
        <button className="more-button" type="button" onClick={signOut} disabled={isSigningOut}>
          로그아웃
        </button>
        {error && <p className="header-user-error" role="alert">{error}</p>}
      </div>
    </details>
  )
}

export function Header({ activeMenu = 'home' }: { activeMenu?: Menu | null } = {}) {
  const user = useContext(AuthUserContext)

  return (
    <header className="site-header">
      <div className={user ? 'shell header-inner header-signed-in' : 'shell header-inner'}>
        <a href="./" className="brand">
          <span className="brand-icon"><Icon name="clover" /></span>
          나의 하루
        </a>
        <nav aria-label="주 메뉴">
          <ul className="menu">
            {menus.map(({ label, view, icon }) => (
              <li key={view}>
                <a href={view === 'tasks' ? taskListHref : `?view=${view}`} className="menu-item"
                  aria-current={view === activeMenu ? 'page' : undefined}>
                  <Icon name={icon} />
                  {view === 'share' ? <span className="share-menu-label">{label}</span> : label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {user && <UserMenu user={user} />}
      </div>
    </header>
  )
}
