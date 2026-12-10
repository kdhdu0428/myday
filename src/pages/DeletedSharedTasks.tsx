import { useRef, useState, type FormEvent } from 'react'
import { SharedTaskImportanceCheckbox } from '../components/SharedTaskImportanceCheckbox'
import { inSharedTaskCategory, notifyImportantSharedTasksChanged, setSharedTasksDeleted, sharedTaskCategories, useSharedTasks, type SharedTask } from '../data/sharedTasks'
import { supabase } from '../data/supabase'
import { SharedTaskActors } from './SharedTaskActors'

type Props = {
  revision: number
  disabled: boolean
  open: boolean
  groupIds?: string[]
  onOpenChange: (open: boolean) => void
  onPending: (pending: boolean) => void
  onChange: () => void
}

const categories = ['shared', 'projects'] as const
const deletionTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

export function DeletedSharedTasks({ revision, disabled, open, groupIds, onOpenChange, onPending, onChange }: Props) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<SharedTask | null>(null)
  const [message, setMessage] = useState('')
  const [deleteRevision, setDeleteRevision] = useState(0)
  const pending = useRef(false)
  const permanentDeleteDialog = useRef<HTMLDialogElement>(null)
  const confirmedIds = useRef<string[]>([])
  const query = useSharedTasks(open, false, revision + deleteRevision, true, false, undefined, false, true)
  const rows = query.status === 'ready' ? query.rows : []
  const selectedRows = rows.filter(({ id }) => selectedIds.has(id))
  const editingVisibleRow = editing !== null && rows.some(({ id }) => id === editing.id)

  function select(id: string, checked: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function confirmPermanentDelete() {
    if (disabled || pending.current || editingVisibleRow || selectedRows.length === 0) return
    confirmedIds.current = selectedRows.map(({ id }) => id)
    permanentDeleteDialog.current?.showModal()
  }

  async function permanentlyDelete() {
    const dialog = permanentDeleteDialog.current
    const ids = confirmedIds.current
    if (!dialog?.open || disabled || pending.current || ids.length === 0) return

    pending.current = true
    onPending(true)
    dialog.close()
    setMessage('영구삭제 중입니다.')
    try {
      if (!supabase) {
        setMessage('Supabase 연결 설정을 확인해 주세요.')
        return
      }

      const deletedIds = new Set<string>()
      const batchSize = 100
      for (let offset = 0; offset < ids.length; offset += batchSize) {
        try {
          const { data, error } = await supabase.from('shared_tasks')
            .delete()
            .in('id', ids.slice(offset, offset + batchSize))
            .eq('is_deleted', true)
            .select('id')
          if (!error) data?.forEach(({ id }) => deletedIds.add(id))
        } catch {
          // Keep items whose deletion could not be confirmed.
        }
      }

      if (deletedIds.size > 0) {
        setSelectedIds(new Set())
        setDeleteRevision((previous) => previous + 1)
      }
      const failed = ids.length - deletedIds.size
      setMessage(failed > 0
        ? `${deletedIds.size}건 영구삭제, ${failed}건 실패. 영구삭제 권한 또는 업무 상태를 확인해 주세요.`
        : `${deletedIds.size}건을 영구삭제했습니다.`)
    } catch {
      setMessage('영구삭제에 실패했습니다. 연결 상태를 확인해 주세요.')
    } finally {
      pending.current = false
      onPending(false)
    }
  }

  async function restore() {
    if (disabled || pending.current || editingVisibleRow || selectedRows.length === 0) return
    pending.current = true
    onPending(true)
    setMessage('복원 중입니다.')
    try {
      const { updated: restored, schemaMissing } = await setSharedTasksDeleted(selectedRows.map(({ id }) => id), false)
      const failed = selectedRows.length - restored.size
      setSelectedIds((previous) => new Set([...previous].filter((id) => !restored.has(id))))
      if (restored.size > 0) {
        onChange()
        notifyImportantSharedTasksChanged()
      }
      const failureReason = schemaMissing
        ? 'Supabase에 삭제 내역 설정을 적용해야 합니다.'
        : '업무 상태 또는 연결 상태를 확인해 주세요.'
      setMessage(failed > 0
        ? `${restored.size}건 복원, ${failed}건 복원 실패. ${failureReason}`
        : `${restored.size}건을 복원했습니다.`)
    } finally {
      pending.current = false
      onPending(false)
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, row: SharedTask) {
    event.preventDefault()
    if (disabled || pending.current) return
    const fields = new FormData(event.currentTarget)
    const title = String(fields.get('title')).trim()
    const date = String(fields.get('date'))
    if (!title || (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000-')))) {
      setMessage('제목과 날짜를 확인해 주세요.')
      return
    }

    pending.current = true
    onPending(true)
    setMessage('수정 내용을 저장 중입니다.')
    try {
      if (!supabase) throw new Error()
      const { data, error } = await supabase.from('shared_tasks').update({
        title,
        date: date || null,
        content: String(fields.get('content')).trim() || null,
        notes: String(fields.get('notes')).trim() || null,
      }).eq('id', row.id).eq('is_deleted', true).eq('updated_at', row.updated_at).select('id').maybeSingle()
      if (error || !data) throw error ?? new Error()
      setEditing(null)
      setMessage('수정 내용을 저장했습니다.')
      onChange()
    } catch {
      setMessage('수정 내용을 저장하지 못했습니다. 업무 상태 또는 연결 상태를 확인해 주세요.')
    } finally {
      pending.current = false
      onPending(false)
    }
  }

  return (
    <details className="task-registration-fields share-deletion-history" open={open} onToggle={(event) => {
      onOpenChange(event.currentTarget.open)
      if (!event.currentTarget.open) setEditing(null)
    }}>
      <summary>삭제된 업무</summary>
      {open && (
        <div className="share-card-fields">
          <div className="share-page-actions">
            <button className="more-button" type="button" disabled={disabled || editingVisibleRow || selectedRows.length === 0}
              onClick={() => void restore()}>선택 항목 복원</button>
            <button className="more-button share-list-delete" type="button" aria-haspopup="dialog"
              disabled={disabled || editingVisibleRow || selectedRows.length === 0}
              onClick={confirmPermanentDelete}>영구삭제</button>
            <span role="status">{message}</span>
          </div>
          {query.status === 'loading' && <p role="status">삭제된 업무를 불러오는 중입니다.</p>}
          {query.status === 'error' && <p role="alert">{query.message}</p>}
          {query.status === 'ready' && !query.hasActorColumns && (
            <p role="status">등록한 사람과 삭제한 사람의 닉네임을 표시하려면 공유 업무 데이터베이스 설정을 업데이트해야 합니다.</p>
          )}
          {query.status === 'ready' && (
            <div className="share-deletion-groups">
              {categories.map((category) => {
                const categoryRows = rows.filter((row) => inSharedTaskCategory(row, category))
                return (
                  <section key={category} aria-labelledby={`share-deleted-${category}`}>
                    <h3 id={`share-deleted-${category}`}>{sharedTaskCategories[category].label}</h3>
                    {categoryRows.length === 0 ? <p>조회할 수 있는 삭제 업무가 없습니다.</p> : (
                      <ul className="share-list-items">
                        {categoryRows.map((row) => (
                          <li key={row.id}>
                            <div className="share-list-item-heading">
                              <input type="checkbox" aria-label={`${row.title} 선택`}
                                checked={selectedIds.has(row.id)} disabled={disabled}
                                onChange={(event) => select(row.id, event.currentTarget.checked)} />
                              <strong>{row.title}</strong>
                              <SharedTaskActors task={row} deleted />
                            </div>
                            <p>날짜 {row.date ? <time dateTime={row.date}>{row.date}</time> : '미지정'}</p>
                            <p className="share-list-details">상세내용 {row.content || '없음'}</p>
                            <p className="share-list-details">비고 {row.notes || '없음'}</p>
                            <p>삭제 일시 {row.deleted_at ? (
                              <time dateTime={row.deleted_at}>{deletionTime.format(new Date(row.deleted_at))}</time>
                            ) : '미기록'}</p>
                            {editing?.id === row.id ? (
                              <form className="share-card-fields" onSubmit={(event) => void saveEdit(event, editing)}>
                                <label>제목<input name="title" defaultValue={editing.title} disabled={disabled} required /></label>
                                <label>날짜<input name="date" type="date" defaultValue={editing.date ?? ''} disabled={disabled} /></label>
                                <label>상세내용<textarea name="content" defaultValue={editing.content ?? ''} disabled={disabled} /></label>
                                <label>비고<textarea name="notes" defaultValue={editing.notes ?? ''} disabled={disabled} /></label>
                                {editing.group_id && groupIds?.includes(editing.group_id) && (
                                  <SharedTaskImportanceCheckbox task={row} disabled={disabled}
                                    onSaved={query.updateTaskImportance} />
                                )}
                                <div className="share-page-actions">
                                  <button className="more-button share-save" disabled={disabled}>수정 저장</button>
                                  <button className="more-button" type="button" disabled={disabled} onClick={() => setEditing(null)}>취소</button>
                                </div>
                              </form>
                            ) : (
                              <button className="more-button" type="button" disabled={disabled || editingVisibleRow}
                                onClick={() => { setMessage(''); setEditing(row) }}>수정</button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </div>
      )}
      <dialog ref={permanentDeleteDialog} className="card task-registration-dialog share-permanent-delete-dialog"
        aria-labelledby="share-permanent-delete-title" aria-describedby="share-permanent-delete-description">
        <h3 id="share-permanent-delete-title">영구삭제 확인</h3>
        <div id="share-permanent-delete-description">
          <p>선택한 내역을 영구삭제 하시겠습니까?</p>
          <p>영구삭제된 내역은 복원할 수 없습니다.</p>
        </div>
        <div className="share-page-actions">
          <button className="more-button share-list-delete" type="button" disabled={disabled}
            onClick={() => void permanentlyDelete()}>예</button>
          <button className="more-button" type="button" autoFocus
            onClick={() => permanentDeleteDialog.current?.close()}>아니오</button>
        </div>
      </dialog>
    </details>
  )
}
