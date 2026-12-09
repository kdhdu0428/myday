import { useContext, useState } from 'react'
import type { FormEvent } from 'react'
import { Header } from '../components/Header'
import { AuthUserContext } from '../data/authUser'
import { isNicknameAvailable, nicknameInUse } from '../data/nicknames'
import { supabase } from '../data/supabase'
import './AuthPage.css'

export function ChangeNicknamePage() {
  const user = useContext(AuthUserContext)
  const displayName = user?.user_metadata.display_name
  const currentNickname = typeof displayName === 'string' ? displayName.trim() : ''
  const [nickname, setNickname] = useState(currentNickname)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function saveNickname(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextNickname = nickname.trim()
    if (!supabase || isSaving || !nextNickname || nextNickname === currentNickname) return

    setIsSaving(true)
    setError('')
    setNotice('')
    try {
      const { error: updateError } = await supabase.auth.updateUser({ data: { display_name: nextNickname } })
      if (updateError) throw updateError
      setNickname(nextNickname)
      setNotice('닉네임을 변경했습니다.')
    } catch {
      const available = nextNickname.toLowerCase() === currentNickname.toLowerCase()
        ? null
        : await isNicknameAvailable(nextNickname).catch(() => null)
      setError(available === false ? nicknameInUse : '닉네임을 변경하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="auth-page">
      <Header activeMenu={null} />
      <main className="shell auth-main">
        <section className="card auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">닉네임 변경</h1>
          <form className="auth-form" onSubmit={saveNickname}>
            <label>
              새 닉네임
              <input value={nickname} autoComplete="nickname" required readOnly={isSaving}
                onChange={event => {
                  setNickname(event.target.value)
                  setError('')
                  setNotice('')
                }} />
            </label>
            <button className="more-button" type="submit"
              disabled={isSaving || !nickname.trim() || nickname.trim() === currentNickname}>
              {isSaving ? '저장 중' : '저장'}
            </button>
            {error && <p className="auth-field-error" role="alert">{error}</p>}
            {notice && <p className="auth-nickname-notice" role="status">{notice}</p>}
            <a className="more-button auth-switch" href="?view=home">홈으로</a>
          </form>
        </section>
      </main>
    </div>
  )
}
