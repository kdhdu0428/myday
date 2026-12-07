import type { SharedTask } from '../data/sharedTasks'

export function SharedTaskActors({ task, deleted = false }: { task: SharedTask; deleted?: boolean }) {
  return (
    <dl className="share-task-actors">
      <div><dt>추가</dt><dd>{task.created_by_name ?? '미기록'}</dd></div>
      {task.updated_by_name && <div><dt>최근 수정</dt><dd>{task.updated_by_name}</dd></div>}
      {deleted && <div><dt>삭제</dt><dd>{task.deleted_by_name ?? '미기록'}</dd></div>}
    </dl>
  )
}
