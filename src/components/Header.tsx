import { useContext, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Icon } from './Icon'
import { AuthUserContext } from '../data/authUser'
import { supabase } from '../data/supabase'
import { deleteTaskNotes } from '../data/taskList'
import { taskListHref } from '../data/taskPeriods'
import './Header.css'

const menus = [
  { label: '홈', view: 'home', icon: 'home', href: '?view=home' },
  { label: '공유', view: 'share', icon: 'users', href: '?view=share' },
  { label: '할 일', view: 'tasks', icon: 'tasks', href: taskListHref },
  { label: '일기', view: 'diary', icon: 'diary', href: '?view=diary' },
  { label: '캘린더', view: 'calendar', icon: 'calendar', href: '?view=calendar' },
] as const

type Menu = (typeof menus)[number]['view']

function UserMenu({ user }: { user: User }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [isWithdrawing, setIsWithdrawing] = useState(false)
  const [error, setError] = useState('')
  const [withdrawalError, setWithdrawalError] = useState('')
  const userMenu = useRef<HTMLDetailsElement>(null)
  const withdrawalDialog = useRef<HTMLDialogElement>(null)
  const displayName = user.user_metadata.display_name
  const nickname = (typeof displayName === 'string' && displayName.trim()) || '사용자'

  useEffect(() => {
    function closeOnOutsideClick(event: MouseEvent) {
      const menu = userMenu.current
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) {
        menu.open = false
      }
    }

    document.addEventListener('click', closeOnOutsideClick, true)
    return () => document.removeEventListener('click', closeOnOutsideClick, true)
  }, [])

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

  async function withdraw() {
    if (!supabase || isWithdrawing || isSigningOut) return
    setIsWithdrawing(true)
    setWithdrawalError('')
    try {
      const { error: deletionError } = await supabase.rpc('delete_own_account')
      if (deletionError) throw deletionError
    } catch {
      setWithdrawalError('회원탈퇴를 완료하지 못했습니다. 다시 시도해 주세요.')
      setIsWithdrawing(false)
      return
    }

    try {
      deleteTaskNotes(user.id)
    } catch {
      // Browser storage may be unavailable.
    }
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      // The account has already been deleted.
    } finally {
      window.location.replace('?view=login')
    }
  }

  return (
    <details ref={userMenu} className="header-user">
      <summary className="menu-item">
        <span>{nickname}</span>
      </summary>
      <div className="card header-user-panel">
        <div className="header-user-name">
          <strong>{nickname}</strong>
          <a className="more-button header-account-link header-change-nickname" href="?view=change-nickname">회원정보 관리</a>
        </div>
        <p>{user.email}</p>
        <a className="more-button header-account-link" href="?view=recovery-code">복구 코드 발급</a>
        <div className="header-user-actions">
          <button className="more-button header-withdraw-button" type="button" disabled={isSigningOut}
            onClick={() => {
              setWithdrawalError('')
              withdrawalDialog.current?.showModal()
            }}>
            회원탈퇴
          </button>
          <button className="more-button header-signout-button" type="button" onClick={signOut} disabled={isSigningOut}>
            로그아웃
          </button>
        </div>
        {error && <p className="header-user-error" role="alert">{error}</p>}
      </div>
      <dialog ref={withdrawalDialog} className="card header-withdraw-dialog"
        aria-labelledby="header-withdraw-title" aria-describedby="header-withdraw-description"
        onCancel={event => { if (isWithdrawing) event.preventDefault() }}>
        <h2 id="header-withdraw-title">탈퇴 하시겠습니까?</h2>
        <p id="header-withdraw-description">
          개인 작성글은 물론 모든 항목을 사용할 수 없게 됩니다.
        </p>
        {withdrawalError && <p className="header-user-error" role="alert">{withdrawalError}</p>}
        <div className="header-user-actions">
          <button className="more-button" type="button" autoFocus disabled={isWithdrawing}
            onClick={() => withdrawalDialog.current?.close()}>
            취소
          </button>
          <button className="more-button header-withdraw-button" type="button" disabled={isWithdrawing}
            onClick={() => void withdraw()}>
            {isWithdrawing ? '탈퇴 처리 중' : '회원탈퇴'}
          </button>
        </div>
      </dialog>
    </details>
  )
}

export function Header({ activeMenu = 'home' }: { activeMenu?: Menu | null } = {}) {
  const user = useContext(AuthUserContext)

  return (
    <header className="site-header">
      <div className={user ? 'shell header-inner header-signed-in' : 'shell header-inner'}>
        <a href="./" className="brand">
          <span className="brand-icon"><Icon name="pageTurn" /></span>
          나의 하루
        </a>
        <nav aria-label="주 메뉴">
          <ul className="menu">
            {menus.map(({ label, view, icon, href }) => (
              <li key={view}>
                <a href={href} className="menu-item"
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
