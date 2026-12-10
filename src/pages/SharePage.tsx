import { useContext, useMemo, useRef, useState, type FormEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { ImportantTaskCheckbox } from '../components/ImportantTaskCheckbox'
import { SharedTaskImportanceCheckbox } from '../components/SharedTaskImportanceCheckbox'
import { ShareGroupSelect } from '../components/ShareGroupSelect'
import { AuthUserContext } from '../data/authUser'
import { taskCategories } from '../data/home'
import { useShareGroupOptions } from '../data/shareGroups'
import { inSharedTaskCategory, notifyImportantSharedTasksChanged, setSharedTaskImportance, setSharedTasksDeleted, sharedTaskCategories, useSharedTasks, type SharedTask, type SharedTaskCategory } from '../data/sharedTasks'
import { supabase } from '../data/supabase'
import { importanceSetupMessage } from '../data/taskImportance'
import { DeletedSharedTasks } from './DeletedSharedTasks'
import { SharedTaskActors } from './SharedTaskActors'
import { SharedTaskListDetails } from './SharedTaskListDetails'
import './BrowsePages.css'
import './TaskRegistrationPage.css'
import './TaskRegistrationDetailsPage.css'
import './SharePage.css'

const shareCards = taskCategories.filter((category) => category.id === 'shared' || category.id === 'projects')
type SaveStatus = 'draft' | 'saved'
const emptyFields = { title: '', date: '', details: '' }

type ShareItem = {
  id: number
  storedId?: string
  category: string
  categoryId: SharedTaskCategory
  groupId: string
  title: string
  date: string
  details: string
  important: boolean
}

export function SharePage() {
  const user = useContext(AuthUserContext)
  const userId = user?.id
  const [items, setItems] = useState<ShareItem[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [selectedStoredIds, setSelectedStoredIds] = useState<Set<string>>(new Set())
  const [discardedItems, setDiscardedItems] = useState<(ShareItem & { deletedByName: string })[]>([])
  const nextItemId = useRef(0)
  const storedItems = useRef(new Map<number, { id: string; status: SaveStatus }>())
  const saving = useRef(false)
  const deleting = useRef(false)
  const editingDeleted = useRef(false)
  const [notes, setNotes] = useState('')
  const [fields, setFields] = useState({ shared: emptyFields, projects: emptyFields })
  const detailsDialog = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<{ row: SharedTask; category: SharedTaskCategory } | null>(null)
  const [importanceError, setImportanceError] = useState('')
  const [keyword, setKeyword] = useState('')
  const [searchDate, setSearchDate] = useState('')
  const [revision, setRevision] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isEditingDeleted, setIsEditingDeleted] = useState(false)
  const [saveMessage, setSaveMessage] = useState('')
  const [deleteMessage, setDeleteMessage] = useState('')
  const [deletedTasksOpen, setDeletedTasksOpen] = useState(false)
  const groupOptions = useShareGroupOptions()
  const groups = groupOptions.status === 'ready' ? groupOptions.groups : []
  const groupIds = useMemo(() => groupOptions.status === 'ready'
    ? groupOptions.groups.map(({ id }) => id)
    : undefined, [groupOptions])
  const canLoadTasks = Boolean(groupIds?.length)
  const query = useSharedTasks(canLoadTasks, false, revision, false, false, groupIds, false, true)
  const searchText = keyword.trim().toLocaleLowerCase()
  const databaseRows = canLoadTasks && query.status === 'ready' ? query.rows : []
  const matchesSearch = (title: string, content: string | null, date: string | null) =>
    (!searchDate || date === searchDate) &&
    (!searchText || title.toLocaleLowerCase().includes(searchText) || Boolean(content?.toLocaleLowerCase().includes(searchText)))
  const visibleRows = databaseRows.filter((row) =>
    matchesSearch(row.title, row.content, row.date),
  )
  const localItems = items.filter(({ storedId, groupId, title, details, date }) =>
    !storedId && groupIds?.includes(groupId) && matchesSearch(title, details, date),
  )
  const listLoading = groupOptions.status === 'loading' || (canLoadTasks && query.status === 'loading')
  const selectedRows = visibleRows.filter(({ id }) => selectedStoredIds.has(id))
  const selectedLocalItems = localItems.filter(({ id }) => selectedIds.has(id))
  const selectionCount = selectedRows.length + selectedLocalItems.length
  const isMutating = isSaving || isDeleting || isEditingDeleted

  function setDeletedMutationPending(pending: boolean) {
    editingDeleted.current = pending
    setIsEditingDeleted(pending)
  }

  function refreshTasks() {
    setRevision((previous) => previous + 1)
  }

  function changeField(category: SharedTaskCategory, field: keyof typeof emptyFields, value: string) {
    setFields((previous) => ({ ...previous, [category]: { ...previous[category], [field]: value } }))
  }

  function addItem(event: FormEvent<HTMLFormElement>, category: string, categoryId: SharedTaskCategory) {
    event.preventDefault()
    if (saving.current || deleting.current || editingDeleted.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    const groupId = String(data.get('groupId') ?? '')
    if (!groups.some(({ id }) => id === groupId)) return
    const title = String(data.get('title')).trim()
    const titleInput = form.elements.namedItem('title') as HTMLInputElement

    if (!title) {
      titleInput.setCustomValidity('제목을 입력해 주세요.')
      titleInput.reportValidity()
      return
    }

    const date = String(data.get('date') ?? '')
    const dateInput = form.elements.namedItem('date') as HTMLInputElement
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000-'))) {
      dateInput.setCustomValidity('날짜를 올바른 형식으로 입력해 주세요.')
      dateInput.reportValidity()
      return
    }

    const item = {
      id: nextItemId.current++,
      category,
      categoryId,
      groupId,
      title,
      date,
      details: String(data.get('details')).trim(),
      important: data.has('is_important'),
    }
    setItems((previous) => [...previous, item])
    setSaveMessage('')
    const importanceInput = form.querySelector<HTMLInputElement>('input[name="is_important"]')
    if (importanceInput) importanceInput.checked = false
  }

  async function saveImportance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview || saving.current || deleting.current || editingDeleted.current) return
    const { row, category } = preview
    const important = new FormData(event.currentTarget).has('is_important')
    if (important === Boolean(row.is_important)) return

    saving.current = true
    setIsSaving(true)
    setImportanceError('')
    try {
      await setSharedTaskImportance(userId, row.id, important)
      setPreview({ row: { ...row, is_important: important }, category })
      query.updateTaskImportance(row.id, important)
    } catch (error) {
      setImportanceError(error instanceof Error ? error.message : '핵심 업무 설정을 저장하지 못했습니다.')
    } finally {
      saving.current = false
      setIsSaving(false)
    }
  }

  async function saveItems(status: SaveStatus) {
    if (saving.current || deleting.current || editingDeleted.current) return
    const pendingItems = items.filter(({ id }) => storedItems.current.get(id)?.status !== 'saved')
    if (pendingItems.length === 0) {
      setSaveMessage('저장할 항목을 먼저 추가해 주세요.')
      return
    }
    if (!supabase) {
      setSaveMessage('Supabase 연결 설정을 확인해 주세요. 입력 내용은 유지됩니다.')
      return
    }

    saving.current = true
    setIsSaving(true)
    setSaveMessage('')
    let completed = 0
    try {
      for (const item of pendingItems) {
        const values = {
          category: sharedTaskCategories[item.categoryId].label,
          group_id: item.groupId,
          title: item.title,
          date: item.date || null,
          content: item.details || null,
          notes: notes.trim() || null,
          status,
        }
        const existing = storedItems.current.get(item.id)
        const table = supabase.from('shared_tasks')
        let storedId: string
        if (!existing && item.important) {
          const { data, error } = await supabase.rpc('create_important_shared_task', { task_fields: values })
          if (error?.code === 'PGRST202') throw new Error(importanceSetupMessage)
          if (error || typeof data !== 'string') throw error ?? new Error('저장된 항목을 확인할 수 없습니다.')
          storedId = data
        } else {
          const request = existing ? table.update(values).eq('id', existing.id).eq('is_deleted', false)
            : table.insert(values)
          let { data, error } = await request.select('id').single()
          if (existing && error?.code === '42703') {
            ({ data, error } = await table.update(values).eq('id', existing.id).select('id').single())
          }
          if (error || !data) throw error ?? new Error('저장된 항목을 확인할 수 없습니다.')
          storedId = data.id
        }
        storedItems.current.set(item.id, { id: storedId, status })
        setItems((previous) => previous.map((entry) => entry.id === item.id ? { ...entry, storedId } : entry))
        selectItem(item.id, false)
        completed++
      }
      setSaveMessage(status === 'draft' ? `${completed}건을 임시저장했습니다.` : `${completed}건을 저장했습니다.`)
    } catch (error) {
      setSaveMessage(error instanceof Error && error.message === importanceSetupMessage
        ? `${importanceSetupMessage} ${completed}건 저장되었으며, 나머지 입력 내용은 유지됩니다.`
        : `저장 중 문제가 발생했습니다. ${completed}건 처리되었으며, 입력 내용은 유지됩니다. 다시 시도해 주세요.`)
    } finally {
      if (completed > 0) {
        refreshTasks()
        notifyImportantSharedTasksChanged()
      }
      saving.current = false
      setIsSaving(false)
    }
  }

  function selectItem(id: number, checked: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function selectStoredItem(id: string, checked: boolean) {
    setSelectedStoredIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function deleteSelectedItems() {
    if (saving.current || deleting.current || editingDeleted.current || selectionCount === 0 ||
      !window.confirm(`선택한 항목 ${selectionCount}건을 삭제할까요?`)) return

    const storedIds = new Set(selectedRows.map(({ id }) => id))
    const displayName = user?.user_metadata.display_name
    const deletedByName = (typeof displayName === 'string' && displayName.trim()) || '사용자'
    for (const item of selectedLocalItems) {
      if (item.storedId) storedIds.add(item.storedId)
    }
    deleting.current = true
    setIsDeleting(true)
    setDeleteMessage('')
    try {
      const { updated: removedStoredIds, schemaMissing } = await setSharedTasksDeleted([...storedIds], true)

      const removedLocalItems = selectedLocalItems.filter(({ storedId }) => !storedId || removedStoredIds.has(storedId))
      const removedRows = selectedRows.filter(({ id }) => removedStoredIds.has(id))
      const removedLocalIds = new Set(removedLocalItems.map(({ id }) => id))
      for (const item of items) {
        if (item.storedId && removedStoredIds.has(item.storedId)) removedLocalIds.add(item.id)
      }
      for (const id of removedLocalIds) storedItems.current.delete(id)
      setItems((previous) => previous.filter(({ id }) => !removedLocalIds.has(id)))
      const discarded = removedLocalItems.filter(({ storedId }) => !storedId)
        .map((item) => ({ ...item, deletedByName }))
      setDiscardedItems((previous) => [...discarded, ...previous])
      setSelectedIds(new Set())
      setSelectedStoredIds(new Set())

      if (removedStoredIds.size > 0) {
        setDeletedTasksOpen(true)
        refreshTasks()
        notifyImportantSharedTasksChanged()
      }

      const removedCount = removedRows.length + removedLocalItems.length
      const failedCount = selectionCount - removedCount
      const failureReason = schemaMissing
        ? 'Supabase에 삭제 내역 설정을 적용해야 합니다.'
        : '업무 상태 또는 연결 상태를 확인해 주세요.'
      setDeleteMessage(failedCount > 0
        ? `${removedCount}건 삭제, ${failedCount}건 삭제 실패. ${failureReason}`
        : `${removedCount}건을 삭제했습니다.`)
    } finally {
      deleting.current = false
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Header activeMenu="share" />
      <main className="shell dashboard browse-page">
        <div className="share-page-heading">
          <div className="share-page-actions">
            <div className="summary-title">
              <span className="icon-box diary"><Icon name="users" /></span>
              <h1>공유</h1>
            </div>
            <div className="share-page-actions">
              <a className="summary-title more-button share-calendar-link" href="?view=shared-calendar">
                <Icon name="calendar" />
                공유캘린더
              </a>
              <a className="summary-title more-button share-task-list-link" href="?view=tasks&category=shared">
                <Icon name="tasks" />
                공유업무목록
              </a>
            </div>
          </div>
          <div className="share-page-actions share-header-group">
              <a className="summary-title more-button" href="?view=share-groups">
                <Icon name="users" />
                그룹관리
              </a>
          </div>
        </div>

        <div className="task-group-grid">
          {shareCards.map(({ id, title, tone }) => (
            <section key={id} className="card task-registration-card share-card" data-tone={tone} aria-labelledby={`share-${id}`}>
              <div className="task-registration-heading share-card-heading">
                <h2 id={`share-${id}`}>{title}</h2>
                <button className="share-card-add-icon" type="submit" form={`share-form-${id}`} aria-label={`${title} 항목 추가`} disabled={isMutating || groups.length === 0}>
                  <Icon name="plus" />
                </button>
              </div>
              <form id={`share-form-${id}`} className="task-registration-fields share-card-fields" onSubmit={(event) => addItem(event, title, id)}>
                <label>
                  소속 그룹
                  <ShareGroupSelect options={groupOptions} />
                </label>
                <label>
                  제목
                  <input name="title" type="text" value={fields[id].title} required
                    onChange={(event) => {
                      event.currentTarget.setCustomValidity('')
                      changeField(id, 'title', event.currentTarget.value)
                    }} />
                </label>
                <label>
                  날짜
                  <input name="date" type="date" value={fields[id].date}
                    onChange={(event) => {
                      event.currentTarget.setCustomValidity('')
                      changeField(id, 'date', event.currentTarget.value)
                    }} />
                </label>
                <label>
                  상세내용
                  <textarea name="details" rows={4} value={fields[id].details}
                    onChange={(event) => changeField(id, 'details', event.currentTarget.value)} />
                </label>
                <ImportantTaskCheckbox disabled={isMutating} />
                <button className="task-group-add" type="submit" aria-label={`${title} 항목 추가`} disabled={isMutating}>
                  <Icon name="plus" /> 항목 추가
                </button>
              </form>
            </section>
          ))}

          <section className="card task-registration-card share-card share-list" data-tone="yellow" aria-labelledby="share-list">
            <div className="task-registration-heading share-card-heading">
              <h2 id="share-list">목록</h2>
              <div className="share-page-actions share-list-actions">
                <button className="more-button share-list-delete" type="button" disabled={isMutating || selectionCount === 0} onClick={() => void deleteSelectedItems()}>
                  삭제
                </button>
                <button className="more-button share-save" type="button" disabled={isMutating} onClick={() => void saveItems('saved')}>저장</button>
              </div>
            </div>
            {(isSaving || saveMessage) && (
              <p className="task-registration-fields share-delete-status" role="status">
                {isSaving ? '저장 중입니다.' : saveMessage}
              </p>
            )}
            <div className="task-registration-fields share-card-fields share-list-search" role="search" aria-label="업무조회">
              <label>제목 또는 업무 내용
                <input type="search" value={keyword} onChange={(event) => {
                  setKeyword(event.currentTarget.value)
                  setSelectedIds(new Set())
                  setSelectedStoredIds(new Set())
                }} />
              </label>
              <label>날짜
                <input type="date" value={searchDate} onChange={(event) => {
                  setSearchDate(event.currentTarget.value)
                  setSelectedIds(new Set())
                  setSelectedStoredIds(new Set())
                }} />
              </label>
            </div>
            {(isDeleting || deleteMessage) && (
              <p className="task-registration-fields share-delete-status" role="status">
                {isDeleting ? '삭제 중입니다.' : deleteMessage}
              </p>
            )}
            <div className="task-registration-fields share-card-fields" aria-live="polite" aria-busy={listLoading || isDeleting}>
              {listLoading && <p role="status">공유 업무를 불러오는 중입니다.</p>}
              {groupOptions.status === 'error' && <p role="alert">소속 그룹을 불러오지 못했습니다.</p>}
              {groupIds?.length === 0 && <p className="share-list-empty">조회할 공유 업무가 없습니다.</p>}
              {canLoadTasks && query.status === 'error' && <p role="alert">{query.message}</p>}
              {canLoadTasks && query.status === 'ready' && !query.hasActorColumns && (
                <p role="status">등록한 사람의 닉네임을 표시하려면 공유 업무 데이터베이스 설정을 업데이트해야 합니다.</p>
              )}
              {canLoadTasks && query.status === 'ready' && shareCards.map(({ id, title }) => {
                const rows = visibleRows.filter((row) => inSharedTaskCategory(row, id))
                return (
                  <section key={id} aria-labelledby={`share-list-${id}`}>
                    <h3 id={`share-list-${id}`}>{title}</h3>
                    {rows.length === 0 ? <p className="share-list-empty">조회할 공유 업무가 없습니다.</p> : (
                      <ul className="share-list-items">
                        {rows.map((row) => (
                          <li key={row.id}>
                            <div className="share-list-item-heading">
                              <input
                                type="checkbox"
                                aria-label={`${title} ${row.title} 선택`}
                                checked={selectedStoredIds.has(row.id)}
                                disabled={isMutating}
                                onChange={(event) => selectStoredItem(row.id, event.currentTarget.checked)}
                              />
                              <button type="button" className="more-button" disabled={isMutating} aria-haspopup="dialog"
                                onClick={() => {
                                  setImportanceError('')
                                  setPreview({ row, category: id })
                                  detailsDialog.current?.showModal()
                                }}>{row.title}</button>
                              <SharedTaskActors task={row} />
                            </div>
                            <SharedTaskListDetails task={row} />
                            <SharedTaskImportanceCheckbox task={row} disabled={isMutating} onSaved={query.updateTaskImportance} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )
              })}
              {localItems.length > 0 && (
                <ul className="share-list-items">
                  {localItems.map(({ id, category, title, date, details, important }) => (
                    <li key={id}>
                      <div className="share-list-item-heading">
                        <input
                          type="checkbox"
                          aria-label={`${category} ${title} 선택`}
                          checked={selectedIds.has(id)}
                          disabled={isMutating}
                          onChange={(event) => selectItem(id, event.currentTarget.checked)}
                        />
                        <h3>{title}</h3>
                      </div>
                      <p className="share-list-meta">
                        <span>{category}</span>
                        <span>임시저장</span>
                        {date && <time dateTime={date}>{date}</time>}
                      </p>
                      {details && <p className="share-list-details">{details}</p>}
                      <ImportantTaskCheckbox checked={important} disabled={isMutating}
                        onChange={(checked) => setItems((previous) => previous.map((item) =>
                          item.id === id ? { ...item, important: checked } : item,
                        ))} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <DeletedSharedTasks revision={revision} disabled={isMutating} open={deletedTasksOpen} groupIds={groupIds}
              onOpenChange={setDeletedTasksOpen} onPending={setDeletedMutationPending} onChange={refreshTasks} />
            {discardedItems.length > 0 && (
              <details className="task-registration-fields share-deletion-history">
                <summary>저장 전 삭제 내역</summary>
                <ul>
                  {discardedItems.map(({ id, category, title, deletedByName }) => (
                    <li key={id}>
                      {title} ({category})
                      <dl className="share-task-actors">
                        <div><dt className="share-task-deleter-label">삭제한 사람</dt><dd>{deletedByName}</dd></div>
                      </dl>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section className="card task-registration-card share-card share-notes" data-tone="yellow" aria-labelledby="share-notes">
            <div className="task-registration-heading share-card-heading">
              <h2 id="share-notes">비고</h2>
            </div>
            <div className="task-registration-fields share-card-fields">
              <textarea rows={4} aria-labelledby="share-notes" value={notes}
                onChange={(event) => setNotes(event.currentTarget.value)} />
            </div>
          </section>
          <div className="share-page-actions share-footer-actions">
            <button className="more-button" type="button" disabled={isMutating} onClick={() => void saveItems('draft')}>임시저장</button>
          </div>
        </div>
        <dialog ref={detailsDialog} className="card task-registration-card task-registration-dialog"
          aria-labelledby="share-details-title" onClose={() => setPreview(null)}
          onCancel={(event) => { if (saving.current) event.preventDefault() }}>
          <h2 id="share-details-title" className="task-registration-heading">업무 상세내용</h2>
          <form className="task-registration-fields share-details-fields" onSubmit={saveImportance}>
            {preview && (
              <>
                <p>{sharedTaskCategories[preview.category].label}</p>
                <h3>{preview.row.title}</h3>
                <p>소속 그룹 · {groups.find(({ id }) => id === preview.row.group_id)?.name
                  || (preview.row.group_id ? '그룹 지정됨' : preview.row.group_id === null ? '그룹 미지정' : '그룹 확인 불가')}</p>
                <SharedTaskActors task={preview.row} />
                <SharedTaskListDetails task={preview.row} />
                {!preview.row.content && <p>등록된 상세내용이 없습니다.</p>}
                {preview.row.notes && (
                  <section aria-label="비고">
                    <h4>비고</h4>
                    <p className="share-list-details">{preview.row.notes}</p>
                  </section>
                )}
                {preview.row.group_id && groupIds?.includes(preview.row.group_id) && (
                  <ImportantTaskCheckbox key={`${preview.row.id}:${preview.row.is_important}`}
                    defaultChecked={preview.row.is_important} disabled={isSaving} />
                )}
              </>
            )}
            {importanceError && <p role="alert">{importanceError}</p>}
            <div className="task-registration-actions">
              <button className="more-button" type="button" disabled={isSaving} onClick={() => detailsDialog.current?.close()}>닫기</button>
              {preview?.row.group_id && groupIds?.includes(preview.row.group_id) && (
                <button className="more-button" type="submit" disabled={isSaving}>{isSaving ? '저장 중' : '저장'}</button>
              )}
            </div>
          </form>
        </dialog>
      </main>
    </>
  )
}
