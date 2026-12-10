import type { SharedTask } from '../data/sharedTasks'

const creationTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

function nicknameLabel(name?: string | null, recorded?: boolean) {
  if (recorded === false) return '미기록'
  return name ?? '닉네임 조회 불가'
}

export function SharedTaskCreator({ task }: { task: SharedTask }) {
  const actors = task.actor_nicknames
  const name = nicknameLabel(actors?.creator_name, actors?.creator_recorded ?? (task.user_id !== null))

  return <span><strong>등록자:</strong> {name}</span>
}

export function SharedTaskActors({ task, deleted = false, showCreator = true }: {
  task: SharedTask
  deleted?: boolean
  showCreator?: boolean
}) {
  const actors = task.actor_nicknames
  return (
    <dl className="share-task-actors">
      {showCreator && (
        <div><dt className="share-task-creator-label">등록한 사람</dt><dd>{nicknameLabel(actors?.creator_name, actors?.creator_recorded)}</dd></div>
      )}
      <div>
        <dt>등록 일시</dt>
        <dd>{task.created_at ? (
          <time dateTime={task.created_at}>{creationTime.format(new Date(task.created_at))}</time>
        ) : '미기록'}</dd>
      </div>
      {actors?.editor_name && <div><dt>최근 수정</dt><dd>{actors.editor_name}</dd></div>}
      {deleted && (
        <div><dt className="share-task-deleter-label">삭제한 사람</dt><dd>{nicknameLabel(actors?.deleter_name, actors?.deleter_recorded)}</dd></div>
      )}
    </dl>
  )
}
