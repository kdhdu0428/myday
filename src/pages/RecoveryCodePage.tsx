import { useState } from 'react'
import { Header } from '../components/Header'
import { supabase } from '../data/supabase'
import './AuthPage.css'

export function RecoveryCodePage() {
  const [code, setCode] = useState('')
  const [isIssuing, setIsIssuing] = useState(false)
  const [error, setError] = useState('')

  async function issueCode() {
    if (isIssuing) return
    setIsIssuing(true)
    setError('')
    try {
      const result = await supabase?.rpc('issue_account_recovery_code')
      if (!result || result.error || typeof result.data !== 'string') throw new Error()
      setCode(result.data)
    } catch {
      setError('복구 코드를 발급하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setIsIssuing(false)
    }
  }

  return (
    <div className="auth-page">
      <Header activeMenu={null} />
      <main className="shell auth-main">
        <section className="card auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">복구 코드 발급</h1>
          <div className="auth-form">
            <p>복구 코드는 비밀번호를 잊었을 때 필요합니다. 발급 즉시 안전한 곳에 보관해 주세요. 새로 발급하면 이전 코드는 만료됩니다.</p>
            {code && (
              <label>
                새 복구 코드
                <input value={code} readOnly autoComplete="off" onFocus={event => event.currentTarget.select()} />
              </label>
            )}
            <button type="button" className="more-button" disabled={isIssuing} onClick={() => void issueCode()}>
              {isIssuing ? '발급 중' : '새 복구 코드 발급'}
            </button>
            {error && <p className="auth-field-error" role="alert">{error}</p>}
            <a className="more-button auth-switch" href="?view=home">홈으로</a>
          </div>
        </section>
      </main>
    </div>
  )
}
