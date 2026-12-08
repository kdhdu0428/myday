import { useContext, useRef, useState } from 'react'
import { AuthUserContext } from '../data/authUser'
import { setSharedTaskImportance, type SharedTask } from '../data/sharedTasks'
import { ImportantTaskCheckbox } from './ImportantTaskCheckbox'

export function SharedTaskImportanceCheckbox({ task, onSaved, disabled }: {
  task: SharedTask
  onSaved: (id: string, important: boolean) => void
  disabled?: boolean
}) {
  const userId = useContext(AuthUserContext)?.id
  const saving = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function save(important: boolean) {
    if (saving.current) return
    saving.current = true
    setPending(true)
    setError('')
    try {
      await setSharedTaskImportance(userId, task.id, important)
      onSaved(task.id, important)
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setError(error instanceof Error ? error.message : '핵심 업무 설정을 저장하지 못했습니다.')
      }
    } finally {
      saving.current = false
      setPending(false)
    }
  }

  return (
    <div>
      <ImportantTaskCheckbox checked={Boolean(task.is_important)} disabled={disabled || pending || !userId}
        onChange={(important) => void save(important)} />
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
