import { useRef, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { supabase } from '../data/supabase'

type Member = { id: string; name: string }
type Group = { id: string; name: string; owner_name: string; is_owner: boolean; members: Member[] }
type GroupMutation =
  | { type: 'create'; name: string }
  | { type: 'add'; groupId: string; nickname: string }
  | { type: 'remove'; groupId: string; member: Member }

function getErrorMessage(code: string, type?: GroupMutation['type']) {
  if (code === 'PGRST202' || code === '42883') return 'Supabase에 그룹 관리 설정을 적용해 주세요.'
  if (code === '42501') return '그룹을 관리할 권한이 없습니다.'
  if (type === 'add') {
    if (code === 'P0002') return '해당 닉네임의 사용자를 찾을 수 없습니다.'
    if (code === 'P0003') return '같은 닉네임을 사용하는 계정이 여러 개 있습니다.'
    if (code === '23505') return '이미 이 그룹에 속한 사용자입니다.'
  }
  return type ? '변경사항을 저장하지 못했습니다. 다시 시도해 주세요.' : '그룹 목록을 불러오지 못했습니다.'
}

export function ShareGroupManagement() {
  const dialog = useRef<HTMLDialogElement>(null)
  const submitting = useRef(false)
  const [pending, setPending] = useState(false)
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [name, setName] = useState('')
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')
  const [loadError, setLoadError] = useState('')
  const group = groups?.find(({ id }) => id === selectedId) ?? groups?.[0]

  async function loadGroups() {
    setLoadError('')
    const result = await supabase?.rpc('list_share_groups')
    if (!result || result.error) {
      setGroups(null)
      setLoadError(getErrorMessage(result?.error?.code ?? ''))
      return
    }
    setGroups(result.data)
  }

  async function run(mutation?: GroupMutation) {
    if (submitting.current) return
    submitting.current = true
    setPending(true)
    setMessage('')
    try {
      if (mutation && supabase) {
        const result = mutation.type === 'create'
          ? await supabase.rpc('create_share_group', { group_name: mutation.name })
          : mutation.type === 'add'
            ? await supabase.rpc('add_share_group_member', { target_group_id: mutation.groupId, nickname: mutation.nickname })
            : await supabase.rpc('remove_share_group_member', { target_group_id: mutation.groupId, target_user_id: mutation.member.id })

        if (result.error) {
          setMessage(getErrorMessage(result.error.code, mutation.type))
          return
        }

        if (mutation.type === 'create') {
          setSelectedId(result.data)
          setName('')
          setNickname('')
          setMessage('그룹을 만들었습니다.')
        } else if (mutation.type === 'add') {
          setNickname('')
          setMessage('구성원을 추가했습니다.')
        } else {
          setMessage('구성원을 제외했습니다.')
        }
      }
      await loadGroups()
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim()) void run({ type: 'create', name: name.trim() })
  }

  function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (group?.is_owner && nickname.trim()) void run({ type: 'add', groupId: group.id, nickname: nickname.trim() })
  }

  function removeMember(member: Member) {
    if (group?.is_owner && window.confirm(`${member.name} 님을 ‘${group.name}’ 그룹에서 제외할까요?`)) {
      void run({ type: 'remove', groupId: group.id, member })
    }
  }

  return (
    <>
      <button className="summary-title more-button" type="button" aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal()
        void run()
      }}>
        <Icon name="users" />
        그룹관리
      </button>
      <dialog className="share-group-dialog" ref={dialog} aria-labelledby="share-group-title"
        onCancel={(event) => { if (submitting.current) event.preventDefault() }}>
        <header className="share-page-actions share-group-heading">
          <h2 id="share-group-title">그룹관리</h2>
          <button className="more-button" type="button" disabled={pending} onClick={() => dialog.current?.close()}>닫기</button>
        </header>
        <form className="share-group-form" onSubmit={createGroup}>
          <label>새 그룹 이름
            <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} />
          </label>
          <button className="more-button share-save" type="submit" disabled={pending || !groups || !name.trim()}>그룹 만들기</button>
        </form>
        {group && (
          <>
            <label className="share-group-picker">그룹 선택
              <select value={group.id} disabled={pending} onChange={(event) => {
                setSelectedId(event.target.value)
                setNickname('')
                setMessage('')
              }}>
                {groups?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <section aria-labelledby="share-group-members">
              <h3 id="share-group-members">구성원</h3>
              <ul className="share-group-members">
                <li><span>{group.owner_name}</span><span>그룹장</span></li>
                {group.members.map((member) => (
                  <li key={member.id}>
                    <span>{member.name}</span>
                    {group.is_owner && (
                      <button className="more-button" type="button" disabled={pending}
                        aria-label={`${member.name} 구성원 제외`} onClick={() => removeMember(member)}>제외</button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            {group.is_owner && (
              <form className="share-group-form" onSubmit={addMember}>
                <label>구성원 닉네임
                  <input value={nickname} onChange={(event) => setNickname(event.target.value)} required />
                </label>
                <button className="more-button" type="submit" disabled={pending || !nickname.trim()}>구성원 추가</button>
              </form>
            )}
          </>
        )}
        {groups?.length === 0 && <p>소속된 그룹이 없습니다.</p>}
        <p role="status">{pending ? '처리 중입니다.' : message}</p>
        {loadError && (
          <div className="share-page-actions">
            <p role="alert">{loadError}</p>
            <button className="more-button" type="button" disabled={pending} onClick={() => void run()}>다시 불러오기</button>
          </div>
        )}
      </dialog>
    </>
  )
}
