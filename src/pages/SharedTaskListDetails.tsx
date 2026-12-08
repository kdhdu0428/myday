import type { SharedTask } from '../data/sharedTasks'

export function SharedTaskListDetails({ task }: { task: SharedTask }) {
  return (
    <>
      <p className="share-list-meta">
        <span>{task.status === 'draft' ? '임시저장' : '저장 완료'}</span>
        {task.date && <time dateTime={task.date}>{task.date}</time>}
      </p>
      {task.content && <p className="share-list-details">{task.content}</p>}
    </>
  )
}
