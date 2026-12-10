import type { SharedTask } from '../data/sharedTasks'

const creationTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })

function nicknameLabel(name?: string | null, recorded?: boolean) {
  if (recorded === false) return '미기록'
  return name ?? '닉네임 조회 불가'
}

export function SharedTaskActors({ task, deleted = false }: { task: SharedTask; deleted?: boolean }) {
  const actors = task.actor_nicknames
  return (
    <dl className="share-task-actors">
      <div><dt>등록한 사람</dt><dd>{nicknameLabel(actors?.creator_name, actors?.creator_recorded)}</dd></div>
      <div>
        <dt>등록 일시</dt>
        <dd>{task.created_at ? (
          <time dateTime={task.created_at}>{creationTime.format(new Date(task.created_at))}</time>
        ) : '미기록'}</dd>
      </div>
      {actors?.editor_name && <div><dt>최근 수정</dt><dd>{actors.editor_name}</dd></div>}
      {deleted && (
        <div><dt>삭제한 사람</dt><dd>{nicknameLabel(actors?.deleter_name, actors?.deleter_recorded)}</dd></div>
      )}
    </dl>
  )
}
