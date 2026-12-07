import { useState } from 'react'
import type { FormEvent } from 'react'
import { Header } from '../components/Header'
import { supabase } from '../data/supabase'
import './AuthPage.css'

export function PasswordResetPage() {
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [isComplete, setIsComplete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    const values = new FormData(event.currentTarget)
    const password = String(values.get('password') ?? '')
    setError('')
    if (temporaryPassword && password !== values.get('passwordConfirmation')) {
      setError('비밀번호가 일치하지 않습니다.')
      return
    }
    if (temporaryPassword && new TextEncoder().encode(password).length > 72) {
      setError('새 비밀번호를 72바이트 이하로 입력해 주세요.')
      return
    }

    setIsSubmitting(true)
    try {
      if (temporaryPassword) {
        const result = await supabase?.rpc('reset_password_with_temporary_password', {
          temporary_password: temporaryPassword,
          new_password: password,
        })
        if (!result || result.error) throw new Error()
        if (result.data !== true) {
          setTemporaryPassword('')
          setError('임시 비밀번호가 만료되었거나 더 이상 사용할 수 없습니다. 복구 코드를 다시 입력해 주세요.')
          return
        }
        setTemporaryPassword('')
        setIsComplete(true)
        return
      }

      const recoveryCode = String(values.get('recoveryCode') ?? '').trim().toLowerCase()
      const result = await supabase?.rpc('exchange_account_recovery_code', { recovery_code: recoveryCode })
      if (!result || result.error) throw new Error()
      if (typeof result.data !== 'string') {
        setError('복구 코드가 올바르지 않습니다. 보관해 둔 최신 코드를 확인해 주세요.')
        return
      }
      setTemporaryPassword(result.data)
    } catch {
      setError(temporaryPassword
        ? '비밀번호를 변경하지 못했습니다. 다시 시도해 주세요.'
        : '임시 비밀번호를 발급하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <Header activeMenu={null} />
      <main className="shell auth-main">
        <section className="card auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">비밀번호 재설정</h1>
          {isComplete ? (
            <div className="auth-form">
              <p role="status">비밀번호를 변경했습니다. 새 비밀번호로 로그인해 주세요.</p>
              <a className="more-button auth-switch" href="?view=login">로그인 화면</a>
            </div>
          ) : <form className="auth-form" onSubmit={handleSubmit}>
            {temporaryPassword ? (
              <>
                <label>
                  임시 비밀번호
                  <input value={temporaryPassword} readOnly aria-describedby="temporary-password-help" />
                </label>
                <p id="temporary-password-help">재설정 전용이며 10분 동안 사용할 수 있습니다.</p>
                <label>
                  새 비밀번호
                  <input name="password" type="password" autoComplete="new-password" minLength={6} required />
                </label>
                <label>
                  새 비밀번호 확인
                  <input name="passwordConfirmation" type="password" autoComplete="new-password" minLength={6} required />
                </label>
              </>
            ) : (
              <label>
                복구 코드
                <input name="recoveryCode" type="password" autoComplete="off" required />
              </label>
            )}
            <div className="auth-actions">
              <button type="submit" className="more-button" disabled={isSubmitting}>
                {temporaryPassword ? '새 비밀번호 저장' : '임시 비밀번호 발급'}
              </button>
              {error && <p className="auth-field-error" role="alert">{error}</p>}
              <a className="more-button auth-switch" href="?view=login">로그인 화면</a>
            </div>
          </form>}
        </section>
      </main>
    </div>
  )
}
