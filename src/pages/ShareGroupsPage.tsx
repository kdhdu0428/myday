import { useContext, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { AuthUserContext } from '../data/authUser'
import { listShareGroups, type Group } from '../data/shareGroups'
import { inSharedTaskCategory, sharedTaskCategories, useSharedTasks } from '../data/sharedTasks'
import { supabase } from '../data/supabase'
import './BrowsePages.css'
import './ShareGroupsPage.css'

type Action = 'create' | 'edit' | 'invite' | 'delete' | 'leave' | 'remove'
type Member = Group['members'][number]
type DiscoverableGroup = { id: string; title: string | null }
type GroupDirectory =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; groups: DiscoverableGroup[] }

const actionLabels = {
  create: '그룹추가',
  edit: '그룹수정',
  invite: '구성원 초대',
  delete: '그룹삭제',
  leave: '그룹 나가기',
  remove: '내보내기',
}

const successMessages = {
  create: '그룹을 만들었습니다.',
  edit: '그룹 정보를 수정했습니다.',
  invite: '구성원을 그룹에 추가했습니다.',
  delete: '그룹을 삭제했습니다.',
  leave: '그룹에서 나갔습니다.',
  remove: '팀원을 그룹에서 내보냈습니다.',
}

function getErrorMessage(code: string, action: Action) {
  if (action === 'invite') {
    if (code === '42501') return '로그인한 그룹 관리자와 팀원만 구성원을 초대할 수 있습니다.'
    if (code === 'P0002') return '해당 사용자를 찾을 수 없습니다.'
    if (code === 'P0003') return '같은 닉네임을 사용하는 계정이 여러 개 있습니다.'
    if (code === '23505') return '이미 그룹에 참여 중인 사용자입니다.'
    if (code === 'PT422') return '자기 자신을 초대할 수 없습니다.'
    return '구성원을 초대하지 못했습니다. 다시 시도해 주세요.'
  }
  if (code === 'PGRST202') return 'Supabase에 최신 그룹 관리 설정을 적용해 주세요.'
  if (action === 'leave') return '그룹에서 나가지 못했습니다. 다시 시도해 주세요.'
  if (code === '42501') return '이 그룹을 관리할 권한이 없습니다.'
  if (action === 'remove') return '팀원을 내보내지 못했습니다. 다시 시도해 주세요.'
  return '변경사항을 저장하지 못했습니다. 다시 시도해 주세요.'
}

function RoleLabel({ admin }: { admin: boolean }) {
  return <span className="groups-role" data-admin={admin}>{admin ? '관리자' : '팀원'}</span>
}

function GroupIcon({ tone }: { tone: string }) {
  return <span className="icon-box groups-icon" data-tone={tone}><Icon name="users" /></span>
}

const tones = ['purple', 'blue', 'pink']

function GroupTasksDialog({ group, onClose }: { group: Group; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const groupIds = useMemo(() => [group.id], [group.id])
  const query = useSharedTasks(true, true, 0, false, false, groupIds)
  const tasks = query.status === 'ready' ? query.rows.filter(task => task.group_id === group.id) : []

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="groups-dialog groups-tasks-dialog"
      aria-labelledby="group-tasks-title" onClose={onClose}>
      <header className="groups-page-heading">
        <h2 id="group-tasks-title">{group.name} 업무</h2>
        <button className="more-button" type="button" autoFocus onClick={() => dialog.current?.close()}>닫기</button>
      </header>
      {query.status === 'loading' && <p role="status">그룹 업무를 불러오는 중입니다.</p>}
      {query.status === 'error' && <p role="alert">{query.message}</p>}
      {query.status === 'ready' && tasks.length === 0 && <p>등록된 그룹 업무가 없습니다.</p>}
      {tasks.length > 0 && (
        <ul className="groups-task-list">
          {tasks.map(task => {
            const category = inSharedTaskCategory(task, 'projects') ? sharedTaskCategories.projects.label
              : inSharedTaskCategory(task, 'shared') ? sharedTaskCategories.shared.label : task.category
            return (
              <li key={task.id}>
                <h3>{task.title}</h3>
                <small>{category}{task.date && <> · <time dateTime={task.date}>{task.date}</time></>}</small>
                {task.content?.trim() && <p>{task.content}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </dialog>
  )
}

export function ShareGroupsPage({ initialGroupId = '' }: { initialGroupId?: string }) {
  const user = useContext(AuthUserContext)
  const dialog = useRef<HTMLDialogElement>(null)
  const searchDialog = useRef<HTMLDialogElement>(null)
  const submitting = useRef(false)
  const [groups, setGroups] = useState<Group[]>([])
  const [directory, setDirectory] = useState<GroupDirectory>({ status: 'loading' })
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null)
  const [joinError, setJoinError] = useState('')
  const [selectedId, setSelectedId] = useState(initialGroupId)
  const [taskGroup, setTaskGroup] = useState<Group | null>(null)
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [dialogError, setDialogError] = useState('')
  const [action, setAction] = useState<Action>('create')
  const [target, setTarget] = useState<Group | null>(null)
  const [targetMember, setTargetMember] = useState<Member | null>(null)
  const [dialogVersion, setDialogVersion] = useState(0)
  const keyword = search.trim().toLocaleLowerCase()
  const groupItems = groups.map((group, index) => ({ group, tone: tones[index % tones.length] }))
  const membershipByGroupId = new Map(groups.map((group) => [group.id, group]))
  const searchResults = groupItems.filter(({ group }) => group.name.toLocaleLowerCase().includes(keyword))
  const selected = groupItems.find(({ group }) => group.id === selectedId) ?? groupItems[0]
  const selectedGroup = selected?.group
  const searchStatus = loading ? '그룹 목록을 불러오는 중입니다.' : loadError

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      const result = await listShareGroups(controller.signal)
      if (controller.signal.aborted) return
      if (!result || result.error || !Array.isArray(result.data)) {
        setGroups([])
        const code = result?.error?.code
        setLoadError(code === 'PGRST202' || code === '42883'
          ? 'Supabase에 그룹 관리 마이그레이션을 적용해 주세요.'
          : '그룹 목록을 불러오지 못했습니다.')
      } else {
        setGroups(result.data)
      }
      setLoading(false)
    }

    void load()
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    const controller = new AbortController()

    async function loadDirectory() {
      const result = await supabase?.rpc('list_discoverable_groups').abortSignal(controller.signal)
      if (controller.signal.aborted) return
      if (!result || result.error || !Array.isArray(result.data)) {
        setDirectory({ status: 'error' })
        return
      }
      setDirectory({ status: 'ready', groups: result.data })
    }

    void loadDirectory()
    return () => controller.abort()
  }, [revision])

  useEffect(() => {
    if (dialogVersion > 0) dialog.current?.showModal()
  }, [dialogVersion])

  function reload() {
    setLoadError('')
    setLoading(true)
    setDirectory({ status: 'loading' })
    setRevision((previous) => previous + 1)
  }

  function openDialog(nextAction: Action, member: Member | null = null) {
    setAction(nextAction)
    setTarget(nextAction === 'create' ? null : selectedGroup)
    setTargetMember(member)
    setDialogError('')
    setNotice('')
    setDialogVersion((previous) => previous + 1)
  }

  async function joinGroup(groupId: string) {
    if (!supabase || joiningGroupId || membershipByGroupId.has(groupId)) return

    setJoiningGroupId(groupId)
    setJoinError('')
    setNotice('')
    try {
      const { error } = await supabase.rpc('join_share_group', { target_group_id: groupId })
      if (error) {
        if (error.code === 'P0002') {
          setJoinError('이미 삭제된 그룹입니다.')
          reload()
        } else {
          setJoinError('그룹에 참여하지 못했습니다. 다시 시도해 주세요.')
        }
        return
      }

      setSelectedId(groupId)
      setNotice('그룹에 참여했습니다.')
      reload()
    } catch {
      setJoinError('그룹에 참여하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setJoiningGroupId(null)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = supabase
    if (!client || submitting.current || (action !== 'create' && !target)) return
    if (action === 'remove' && (!target?.is_owner || !targetMember)) return
    if (action === 'invite' && (!user || !groups.some(({ id }) => id === target?.id))) {
      setDialogError(getErrorMessage('42501', action))
      return
    }

    const fields = new FormData(event.currentTarget)
    const groupName = String(fields.get('name') ?? '').trim()
    const description = String(fields.get('description') ?? '').trim()
    const nickname = String(fields.get('nickname') ?? '').trim()
    if ((action === 'create' || action === 'edit') && !groupName) {
      setDialogError('그룹 이름을 입력해 주세요.')
      return
    }
    if (action === 'invite' && !nickname) {
      setDialogError('닉네임을 입력해 주세요.')
      return
    }

    const targetId = target?.id
    submitting.current = true
    setPending(true)
    setDialogError('')
    try {
      const result = await (() => {
        switch (action) {
          case 'create':
            return client.rpc('create_share_group', { group_name: groupName, group_description: description })
          case 'edit':
            return client.rpc('update_share_group', { target_group_id: targetId, group_name: groupName, group_description: description })
          case 'invite':
            return client.rpc('add_share_group_member', { target_group_id: targetId, nickname })
          case 'delete':
            return client.rpc('delete_share_group', { target_group_id: targetId })
          case 'leave':
            return client.rpc('leave_share_group', { target_group_id: targetId })
          case 'remove':
            return client.rpc('remove_share_group_member', { target_group_id: targetId, target_user_id: targetMember?.id })
        }
      })()

      if (result.error) {
        setDialogError(getErrorMessage(result.error.code, action))
        return
      }
      if (action === 'create') setSelectedId(result.data)
      if (action === 'delete' || action === 'leave') {
        setGroups((previous) => previous.filter(({ id }) => id !== targetId))
        setSelectedId('')
      }
      setNotice(successMessages[action])
      dialog.current?.close()
      reload()
    } catch {
      setDialogError(getErrorMessage('', action))
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  return (
    <>
      <Header activeMenu="share" />
      <main className="shell dashboard browse-page groups-page">
        <header className="groups-page-heading">
          <div>
            <div className="groups-heading-title">
              <h1>그룹관리</h1>
              <a className="more-button groups-shared-tasks-link" href="?view=tasks&category=shared&scope=my-groups">
                <Icon name="tasks" /> 공유 업무
              </a>
            </div>
            <p>소속된 그룹을 확인하고, 그룹 정보와 구성원을 관리할 수 있습니다.</p>
          </div>
          <div className="groups-actions">
            <form className="groups-search-form" role="search" onSubmit={(event) => {
              event.preventDefault()
              if (keyword) searchDialog.current?.showModal()
            }}>
              <input className="groups-search" type="search" aria-label="그룹 이름 검색"
                placeholder="그룹 이름 검색" value={search} onChange={(event) => setSearch(event.target.value)} />
              <button className="groups-search-submit" type="submit" aria-label="검색" aria-haspopup="dialog"
                disabled={!keyword}><Icon name="search" /></button>
            </form>
            <button className="more-button groups-add" type="button" aria-haspopup="dialog" onClick={() => openDialog('create')}>
              <Icon name="plus" /> 그룹추가
            </button>
          </div>
        </header>

        {notice && <p role="status">{notice}</p>}
        <div className="groups-grid">
          <section className="card groups-panel" aria-labelledby="my-groups">
            <header className="groups-panel-heading groups-list-heading">
              <h2 id="my-groups">내 그룹 목록</h2>
              <span>전체 {groupItems.length}개</span>
            </header>
            {loading && <p className="groups-detail" role="status">그룹을 불러오는 중입니다.</p>}
            {loadError && (
              <div className="groups-detail">
                <p role="alert">{loadError}</p>
                <button className="more-button" type="button" onClick={reload}>다시 불러오기</button>
              </div>
            )}
            {!loading && !loadError && groupItems.length === 0 && (
              <p className="groups-detail">소속된 그룹이 없습니다.</p>
            )}
            {groupItems.length > 0 && (
              <ul className="groups-list">
                {groupItems.map(({ group, tone }) => (
                  <li key={group.id}>
                    <button className="groups-option" type="button" aria-pressed={selectedGroup?.id === group.id}
                      onClick={() => setSelectedId(group.id)}>
                      <GroupIcon tone={tone} />
                      <span className="groups-option-description">
                        <strong>{group.name}</strong>
                        <span>구성원 {group.members.length + 1}명</span>
                      </span>
                      <RoleLabel admin={group.is_owner} />
                      <Icon name="chevronRight" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card groups-panel" aria-labelledby="group-details">
            <header className="groups-panel-heading groups-detail-heading">
              <h2 id="group-details">그룹 상세정보</h2>
              <div className="groups-actions">
                <button className="more-button" type="button" aria-haspopup="dialog" disabled={loading || !selectedGroup}
                  onClick={() => openDialog('edit')}><Icon name="edit" /> 그룹수정</button>
                <button className="more-button" type="button" aria-haspopup="dialog" disabled={!user || loading || !selectedGroup}
                  onClick={() => openDialog('invite')}><Icon name="userPlus" /> 구성원 초대</button>
                {selectedGroup && !selectedGroup.is_owner && (
                  <button className="more-button groups-delete" type="button" aria-haspopup="dialog" disabled={!user || loading}
                    onClick={() => openDialog('leave')}>{actionLabels.leave}</button>
                )}
              </div>
            </header>
            {selected && selectedGroup && (
              <div className="groups-detail">
                <div className="groups-summary">
                  <div className="groups-summary-heading">
                    <GroupIcon tone={selected.tone} />
                    <div>
                      <div className="groups-actions">
                        <h3>
                          <button className="groups-task-trigger" type="button" aria-haspopup="dialog"
                            aria-label={`${selectedGroup.name} 업무 보기`} onClick={() => setTaskGroup(selectedGroup)}>
                            {selectedGroup.name}
                          </button>
                        </h3>
                        {selectedGroup.is_owner && (
                          <button className="more-button groups-delete" type="button" aria-haspopup="dialog" disabled={loading}
                            onClick={() => openDialog('delete')}><Icon name="trash" /> 그룹삭제</button>
                        )}
                      </div>
                      {selectedGroup.description && <p>{selectedGroup.description}</p>}
                    </div>
                  </div>
                  <dl className="groups-metadata">
                    <div><dt>구성원 수</dt><dd>{selectedGroup.members.length + 1}명</dd></div>
                    <div><dt>내 권한</dt><dd><RoleLabel admin={selectedGroup.is_owner} /></dd></div>
                    <div><dt>그룹 생성일</dt><dd>{selectedGroup.created_on
                      ? <time dateTime={selectedGroup.created_on}>{selectedGroup.created_on}</time>
                      : '기록 없음'}</dd></div>
                  </dl>
                </div>
                <section aria-labelledby="group-members">
                  <div className="groups-members-heading">
                    <h3 id="group-members">그룹 구성원</h3>
                    <span>{selectedGroup.members.length + 1}명</span>
                  </div>
                  <ul className="groups-members">
                    <li>
                      <span className="groups-avatar" aria-hidden="true">{selectedGroup.owner_name[0]}</span>
                      <span>{selectedGroup.owner_name}{selectedGroup.owner_id === user?.id && ' (나)'}</span>
                      <RoleLabel admin />
                    </li>
                    {selectedGroup.members.map((member) => (
                      <li key={member.id}>
                        <span className="groups-avatar" aria-hidden="true">{member.name[0]}</span>
                        <span>{member.name}{member.id === user?.id && ' (나)'}</span>
                        <RoleLabel admin={false} />
                        {selectedGroup.is_owner && (
                          <button className="more-button groups-delete groups-remove-member" type="button" aria-haspopup="dialog"
                            aria-label={`${member.name} 내보내기`} disabled={loading}
                            onClick={() => openDialog('remove', member)}>{actionLabels.remove}</button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </section>
        </div>

        <section className="card groups-panel" aria-labelledby="group-directory-title">
          <header className="groups-panel-heading groups-list-heading">
            <h2 id="group-directory-title">전체 그룹 목록</h2>
            {directory.status === 'ready' && <span>전체 {directory.groups.length}개</span>}
          </header>
          {directory.status === 'loading' && <p className="groups-detail" role="status">그룹을 불러오는 중입니다.</p>}
          {directory.status === 'error' && <p className="groups-detail" role="alert">그룹 목록을 불러오지 못했습니다.</p>}
          {joinError && <p className="groups-detail" role="alert">{joinError}</p>}
          {directory.status === 'ready' && (directory.groups.length === 0
            ? <p className="groups-detail">등록된 그룹이 없습니다.</p>
            : (
              <ul className="groups-list">
                {directory.groups.map((group, index) => {
                  const membership = membershipByGroupId.get(group.id)
                  const isJoining = joiningGroupId === group.id
                  return (
                    <li className="groups-option" key={group.id}>
                      <GroupIcon tone={tones[index % tones.length]} />
                      <strong className="groups-option-description">{group.title ?? '제목 없음'}</strong>
                      <button className="more-button groups-join-button" type="button"
                        disabled={loading || joiningGroupId !== null || Boolean(membership)}
                        onClick={() => void joinGroup(group.id)}>
                        {membership?.is_owner ? '내 그룹' : membership ? '참여 완료' : isJoining ? '처리 중' : '그룹참여'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            ))}
        </section>

        {taskGroup && <GroupTasksDialog group={taskGroup} onClose={() => setTaskGroup(null)} />}

        <dialog ref={searchDialog} className={`groups-dialog${searchStatus || searchResults.length === 0 ? ' groups-search-empty' : ''}`}
          aria-labelledby="groups-search-title">
          {searchStatus || searchResults.length === 0 ? (
            <>
              <h2 id="groups-search-title" aria-live="polite">{searchStatus || '검색 결과가 없습니다.'}</h2>
              {loadError && <button className="more-button" type="button" onClick={reload}>다시 불러오기</button>}
              <button className="more-button" type="button" onClick={() => searchDialog.current?.close()}>확인</button>
            </>
          ) : (
            <>
              <header className="groups-page-heading">
                <h2 id="groups-search-title">검색 결과 {searchResults.length}개</h2>
                <button className="more-button" type="button" onClick={() => searchDialog.current?.close()}>닫기</button>
              </header>
              <ul className="groups-list">
                {searchResults.map(({ group, tone }) => (
                  <li key={group.id}>
                    <button className="groups-option" type="button" onClick={() => {
                      setSelectedId(group.id)
                      searchDialog.current?.close()
                    }}>
                      <GroupIcon tone={tone} />
                      <span className="groups-option-description"><strong>{group.name}</strong></span>
                      <Icon name="chevronRight" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </dialog>

        <dialog ref={dialog} className="groups-dialog" aria-labelledby="groups-dialog-title"
          onCancel={(event) => { if (submitting.current) event.preventDefault() }}>
          <h2 id="groups-dialog-title">{actionLabels[action]}</h2>
          <form key={dialogVersion} onSubmit={submit}>
            {(action === 'create' || action === 'edit') && (
              <>
                <label>그룹 이름<input name="name" defaultValue={target?.name} maxLength={60} required disabled={pending} /></label>
                <label>그룹 설명<textarea name="description" defaultValue={target?.description} maxLength={500} rows={3} disabled={pending} /></label>
              </>
            )}
            {action === 'invite' && (
              <label>초대할 사용자 닉네임<input name="nickname" required disabled={pending} /></label>
            )}
            {action === 'delete' && <p>‘{target?.name}’ 그룹과 구성원 정보를 삭제할까요?</p>}
            {action === 'leave' && <p>‘{target?.name}’ 그룹에서 나갈까요?</p>}
            {action === 'remove' && <p>‘{targetMember?.name}’ 님을 ‘{target?.name}’ 그룹에서 내보낼까요?</p>}
            {dialogError && <p role="alert">{dialogError}</p>}
            <div className="groups-actions">
              <button className="more-button" type="button" disabled={pending} onClick={() => dialog.current?.close()}>취소</button>
              <button className={`more-button ${action === 'delete' || action === 'leave' || action === 'remove' ? 'groups-delete' : 'groups-add'}`} type="submit"
                disabled={pending}>{pending ? '처리 중' : actionLabels[action]}</button>
            </div>
          </form>
        </dialog>
      </main>
    </>
  )
}
