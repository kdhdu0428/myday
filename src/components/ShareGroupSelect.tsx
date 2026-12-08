import { type useShareGroupOptions } from '../data/shareGroups'

export function ShareGroupSelect({ options, disabled = false, label }: {
  options: ReturnType<typeof useShareGroupOptions>
  disabled?: boolean
  label?: string
}) {
  const groups = options.status === 'ready' ? options.groups : []
  const placeholder = options.status === 'loading' ? '그룹을 불러오는 중'
    : options.status === 'error' ? '그룹을 불러오지 못했습니다'
    : groups.length === 0 ? '소속된 그룹이 없습니다' : '그룹 선택'

  return (
    <select name="groupId" aria-label={label} defaultValue="" required disabled={disabled || groups.length === 0}>
      <option value="">{placeholder}</option>
      {groups.map(({ id, name }) => <option key={id} value={id}>{name || '제목 없음'}</option>)}
    </select>
  )
}
