import type { SharedTask } from '../data/sharedTasks'
import { SharedTaskCreator } from './SharedTaskActors'

export function SharedTaskListDetails({ task, showCreator = false }: { task: SharedTask; showCreator?: boolean }) {
  return (
    <>
      <p className="share-list-meta">
        <span>{task.status === 'draft' ? '임시저장' : '저장 완료'}</span>
        {task.date && <time dateTime={task.date}>{task.date}</time>}
        {showCreator && <SharedTaskCreator task={task} />}
      </p>
      {task.content && <p className="share-list-details">{task.content}</p>}
    </>
  )
}
