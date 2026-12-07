import { useState } from 'react'
import type { FormEvent } from 'react'
import type { SignUpWithPasswordCredentials } from '@supabase/supabase-js'
import { Header } from '../components/Header'
import { supabase } from '../data/supabase'
import './AuthPage.css'

type SignupField = 'email' | 'password' | 'passwordConfirmation' | 'nickname'
type SignupErrors = Partial<Record<SignupField, string>>
const nicknameInUse = '중복된 닉네임입니다'
const nicknameCheckFailed = '닉네임을 확인하지 못했습니다. 다시 시도해 주세요.'

async function isNicknameAvailable(nickname: string) {
  const result = await supabase?.rpc('is_nickname_available', { candidate: nickname })
  if (result?.error || typeof result?.data !== 'boolean') throw new Error(nicknameCheckFailed)
  return result.data
}

function prepareSignup(form: HTMLFormElement) {
  const fields = form.elements
  const email = fields.namedItem('email') as HTMLInputElement
  const password = fields.namedItem('password') as HTMLInputElement
  const confirmation = fields.namedItem('passwordConfirmation') as HTMLInputElement
  const nickname = fields.namedItem('nickname') as HTMLInputElement
  nickname.value = nickname.value.trim()

  const nextErrors: SignupErrors = {}
  if (!email.value) nextErrors.email = '이메일을 입력해 주세요.'
  else if (email.validity.typeMismatch) nextErrors.email = '올바른 이메일 형식으로 입력해 주세요.'

  if (!password.value) nextErrors.password = '비밀번호를 입력해 주세요.'
  else if (password.value.length < 6) nextErrors.password = '비밀번호를 6자 이상 입력해 주세요.'

  if (!confirmation.value) nextErrors.passwordConfirmation = '비밀번호 확인을 입력해 주세요.'
  else if (confirmation.value !== password.value) nextErrors.passwordConfirmation = '비밀번호가 일치하지 않습니다.'

  if (!nickname.value) nextErrors.nickname = '닉네임을 입력해 주세요.'

  if (Object.keys(nextErrors).length > 0) return { errors: nextErrors, credentials: null }

  const credentials = {
    email: email.value,
    password: password.value,
    options: { data: { display_name: nickname.value } },
  } satisfies SignUpWithPasswordCredentials

  return { errors: nextErrors, credentials }
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup'
  const title = isSignup ? '회원가입' : '로그인'
  const [errors, setErrors] = useState<SignupErrors>({})
  const [notice, setNotice] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [isSigningUp, setIsSigningUp] = useState(false)
  const [isCheckingNickname, setIsCheckingNickname] = useState(false)
  const [nicknameNotice, setNicknameNotice] = useState('')

  async function checkNickname(form: HTMLFormElement | null) {
    if (!form || isCheckingNickname || isSigningUp) return

    const field = form.elements.namedItem('nickname') as HTMLInputElement
    const nickname = field.value.trim()
    field.value = nickname
    setErrors(current => ({ ...current, nickname: undefined }))
    setNicknameNotice('')
    if (!nickname) {
      setErrors(current => ({ ...current, nickname: '닉네임을 입력해 주세요.' }))
      field.focus()
      return
    }

    setIsCheckingNickname(true)
    try {
      const available = await isNicknameAvailable(nickname)
      if (!field.isConnected || field.value.trim() !== nickname) return
      setNicknameNotice(available ? '사용가능합니다.' : nicknameInUse)
    } catch {
      if (field.isConnected && field.value.trim() === nickname) setNicknameNotice(nicknameCheckFailed)
    } finally {
      setIsCheckingNickname(false)
    }
  }

  async function handleSignIn(form: HTMLFormElement) {
    if (isSigningIn) return

    const values = new FormData(form)
    const email = String(values.get('email') ?? '').trim()
    const password = String(values.get('password') ?? '')
    const nextErrors: SignupErrors = {}
    if (!email) nextErrors.email = '이메일을 입력해 주세요.'
    if (!password) nextErrors.password = '비밀번호를 입력해 주세요.'
    setErrors(nextErrors)
    setNotice('')
    if (!email || !password) return

    setIsSigningIn(true)
    try {
      const result = await supabase?.auth.signInWithPassword({ email, password })
      if (result?.data.session && !result.error) {
        window.location.replace('?view=home')
        return
      }
    } catch {
      // Display the same message for failed requests and rejected credentials.
    }
    setNotice('이메일 또는 비밀번호를 확인해 주세요.')
    setIsSigningIn(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isSignup) {
      void handleSignIn(event.currentTarget)
      return
    }

    if (isSigningUp || isCheckingNickname) return

    const { errors: nextErrors, credentials } = prepareSignup(event.currentTarget)
    setErrors(nextErrors)
    setNotice('')
    setNicknameNotice('')
    if (!credentials) return

    const nickname = credentials.options.data.display_name
    setIsSigningUp(true)
    try {
      const available = await isNicknameAvailable(nickname).catch(() => null)
      if (available !== true) {
        setNicknameNotice(available === false ? nicknameInUse : nicknameCheckFailed)
        return
      }

      const result = await supabase?.auth.signUp(credentials)
      if (result && !result.error) {
        if (result.data.session) {
          window.location.replace('?view=home')
          return
        }
        setNotice('회원가입 요청이 접수되었습니다. 현재 로그인 세션이 생성되지 않았습니다.')
        return
      }
      if (await isNicknameAvailable(nickname).catch(() => null) === false) {
        setNicknameNotice(nicknameInUse)
        return
      }
    } catch {
      // Use the same message for rejected requests and connection failures.
    } finally {
      setIsSigningUp(false)
    }
    setNotice('회원가입을 처리하지 못했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.')
  }

  function fieldProps(field: SignupField) {
    return {
      name: field,
      required: true,
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby': errors[field] ? `auth-error-${field}` : undefined,
    }
  }

  function renderError(field: SignupField) {
    return errors[field] && (
      <span className="auth-field-error" id={`auth-error-${field}`} role="alert">
        {errors[field]}
      </span>
    )
  }

  return (
    <div className="auth-page">
      <Header activeMenu={null} />
      <main className="shell auth-main">
        <section className="card auth-card" aria-labelledby="auth-title">
          <h1 id="auth-title">{title}</h1>
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label>
              {isSignup ? '이메일' : '아이디(이메일)'}
              <input type="email" autoComplete="username" {...fieldProps('email')} />
              {renderError('email')}
            </label>
            <label>
              비밀번호
              <input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 6 : undefined} {...fieldProps('password')} />
              {renderError('password')}
            </label>
            {!isSignup && (
              <div className="auth-login-options">
                <label className="auth-remember">
                  <input type="checkbox" />
                  로그인상태유지
                </label>
                <a className="auth-recovery" href="?view=reset-password">아이디/비밀번호 찾기</a>
              </div>
            )}
            {isSignup && (
              <>
                <label>
                  비밀번호 확인
                  <input type="password" autoComplete="new-password" {...fieldProps('passwordConfirmation')} />
                  {renderError('passwordConfirmation')}
                </label>
                <div className="auth-nickname">
                  <label>
                    닉네임
                    <input type="text" autoComplete="nickname" readOnly={isSigningUp} {...fieldProps('nickname')}
                      onChange={() => setNicknameNotice('')} />
                  </label>
                  <button type="button" className="more-button auth-nickname-check"
                    disabled={isCheckingNickname || isSigningUp}
                    onClick={event => void checkNickname(event.currentTarget.form)}>
                    {isCheckingNickname ? '확인 중' : '중복확인'}
                  </button>
                  {renderError('nickname')}
                  <p className="auth-nickname-notice" role="status">{nicknameNotice}</p>
                </div>
              </>
            )}
            <div className="auth-actions">
              <button type="submit" className="more-button" disabled={isSigningIn || isSigningUp || isCheckingNickname}>
                {isSigningUp ? '회원가입 처리 중' : title}
              </button>
              <p className="auth-notice" role="status">{notice}</p>
              <a className="more-button auth-switch" href={isSignup ? '?view=login' : '?view=signup'}>
                {isSignup ? '로그인 화면' : '회원가입'}
              </a>
            </div>
          </form>
        </section>
      </main>
    </div>
  )
}
