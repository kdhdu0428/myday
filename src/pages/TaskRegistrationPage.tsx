import { useState, type SubmitEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate } from '../data/home'
import { supabase } from '../data/supabase'
import { addRegisteredTask } from '../data/taskList'
import { notifyTodosChanged } from '../data/todos'
import './BrowsePages.css'
import './TaskRegistrationPage.css'

export function TaskRegistrationPage() {
  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box pink"><Icon name="tasks" /></span>
          <h1>할 일 등록</h1>
        </div>

        <section className="card task-registration-card" aria-labelledby="task-basic-info">
          <h2 id="task-basic-info" className="task-registration-heading">기본 정보</h2>
          <TaskRegistrationForm onRegistered={() => window.location.assign('?view=tasks')} />
        </section>
      </main>
    </>
  )
}

export function TaskRegistrationForm({ category, onRegistered, onCancel }: {
  category?: 'projects'
  onRegistered: () => void
  onCancel?: () => void
}) {
  const [isSaving, setIsSaving] = useState(false)

  async function registerTask(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return

    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    const date = String(fields.get('date'))
    const details = String(fields.get('details')).trim()

    if (!title) {
      window.alert('제목을 입력해 주세요.')
      return
    }

    if (category) {
      addRegisteredTask(title, date, details, category)
      onRegistered()
      return
    }

    if (!supabase) {
      window.alert('Supabase 연결 설정이 없어 할 일을 저장할 수 없습니다.')
      return
    }

    setIsSaving(true)
    try {
      const { error } = await supabase.from('todos').insert({
        title,
        due_date: date || null,
        description: details || null,
      })

      if (error) throw error
    } catch (error) {
      const isPermissionDenied = typeof error === 'object' && error !== null &&
        'code' in error && error.code === '42501'

      window.alert(isPermissionDenied
        ? '저장 권한이 없어 할 일을 저장할 수 없습니다.'
        : '할 일을 저장하지 못했습니다. 다시 시도해 주세요.')
      return
    } finally {
      setIsSaving(false)
    }

    notifyTodosChanged()
    window.alert('할 일을 저장했습니다.')
    onRegistered()
  }

  return (
    <form className="task-registration-fields" onSubmit={registerTask}>
      <label>
        제목
        <input name="title" type="text" placeholder="예: 이번 주 일정 정리하기" required />
      </label>
      <label>
        날짜
        <input name="date" type="date" defaultValue={category ? sampleDate : undefined} required={Boolean(category)} />
      </label>
      <label className="task-registration-details">
        상세내용
        <textarea name="details" rows={5} placeholder="예: 예정된 일정을 확인하고 우선순위를 정리하기" />
      </label>
      <div className="task-registration-actions">
        {onCancel && <button type="button" className="more-button" onClick={onCancel}>취소</button>}
        <button type="submit" className="more-button" disabled={isSaving}>{category ? '추가' : '저장'}</button>
      </div>
    </form>
  )
}
