import { useContext, useEffect, useState } from 'react'
import { AuthUserContext } from '../data/authUser'
import { listShareGroups, type Group } from '../data/shareGroups'
import { Icon } from './Icon'
import './HomeGroupsAndMap.css'

export function HomeGroupsPanel() {
  const userId = useContext(AuthUserContext)?.id
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()

    async function load() {
      try {
        const result = await listShareGroups(controller.signal)
        if (controller.signal.aborted) return
        if (!result || result.error || !Array.isArray(result.data)) {
          setLoadError(true)
          return
        }
        setGroups(result.data)
      } catch {
        if (!controller.signal.aborted) setLoadError(true)
      }
    }

    queueMicrotask(() => {
      if (!controller.signal.aborted) void load()
    })
    return () => controller.abort()
  }, [userId])

  return (
    <section className="card home-groups-panel" aria-labelledby="home-groups-title">
      <header className="home-groups-heading">
        <h2 id="home-groups-title">내 공유 그룹</h2>
        {userId && <a href="?view=share-groups" className="home-groups-link">그룹관리 <Icon name="chevronRight" /></a>}
      </header>
      {!userId && <p className="home-groups-status">로그인하면 참여 중인 그룹을 볼 수 있습니다.</p>}
      {userId && loadError && <p className="home-groups-status" role="status">그룹 목록을 불러오지 못했습니다.</p>}
      {userId && !loadError && groups === null && <p className="home-groups-status" role="status">그룹을 불러오는 중입니다.</p>}
      {userId && groups?.length === 0 && <p className="home-groups-status">참여 중인 그룹이 없습니다.</p>}
      {userId && groups && groups.length > 0 && (
        <ul className="home-group-list">
          {groups.map(group => (
            <li key={group.id} className={group.name === '프로젝트1' ? 'home-group-project' : undefined}>
              <a className="home-group-item" href={`?view=share-groups&group=${encodeURIComponent(group.id)}`}>
                <span className="home-group-icon"><Icon name="users" /></span>
                <strong>{group.name}</strong>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
