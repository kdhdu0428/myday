import { Fragment, useContext, useState, type SubmitEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { ImportantTaskCheckbox } from '../components/ImportantTaskCheckbox'
import { AuthUserContext } from '../data/authUser'
import { taskGroups } from '../data/taskCategorySamples'
import { deleteStoredTodo, saveTodoDetails, toggleTodoCompletion, useTodo, useTodoMutation } from '../data/todos'
import './BrowsePages.css'
import './TaskRegistrationPage.css'
import './TaskRegistrationDetailsPage.css'

const dueDateFormatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'UTC' })
const completedAtFormatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeStyle: 'short' })

function StoredTaskDetails({ id }: { id: string }) {
  const userId = useContext(AuthUserContext)?.id
  const query = useTodo(id)
  const todo = query.status === 'ready' ? query.data : null
  const [isEditing, setIsEditing] = useState(false)
  const { isPending, run } = useTodoMutation()

  function saveDetails(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!todo || !isEditing) return
    const fields = new FormData(event.currentTarget)

    void run(async () => {
      const updated = await saveTodoDetails(userId, todo.id, fields, todo.is_important)
      query.updateData(() => updated)
      setIsEditing(false)
      window.alert('수정한 할 일을 저장했습니다.')
    })
  }

  function changeCompletion() {
    if (!todo) return
    void run(async () => {
      const updated = await toggleTodoCompletion(userId, todo.id, todo.is_completed)
      query.updateData(() => updated)
      window.alert(updated.is_completed ? '할 일을 완료했습니다.' : '할 일을 미완료로 변경했습니다.')
    })
  }

  function removeTodo() {
    if (!todo || isPending || !window.confirm('이 할 일을 삭제할까요?')) return
    void run(async () => {
      await deleteStoredTodo(userId, todo.id)
      query.updateData(() => null)
      window.alert('할 일을 삭제했습니다.')
      window.location.assign('?view=tasks')
    })
  }

  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box pink"><Icon name="tasks" /></span>
          <h1>{isEditing ? '할 일 수정' : '할 일 상세'}</h1>
        </div>
        <section className="card task-registration-card" aria-labelledby="task-detail-title"
          aria-busy={query.status === 'loading' || isPending}>
          <h2 id="task-detail-title" className="task-registration-heading">기본 정보</h2>
          <form className="task-registration-fields" onSubmit={saveDetails}>
            {todo ? (
              isEditing ? (
                <Fragment key="editing">
                  <label>제목<input name="title" defaultValue={todo.title} required readOnly={isPending} /></label>
                  <label>날짜<input name="date" type="date" defaultValue={todo.due_date ?? ''} readOnly={isPending} /></label>
                  <label className="task-registration-details">
                    상세내용
                    <textarea name="description" defaultValue={todo.description ?? ''} rows={5} readOnly={isPending} />
                  </label>
                  <ImportantTaskCheckbox defaultChecked={todo.is_important} disabled={isPending} />
                </Fragment>
              ) : <>
                <label>제목<input value={todo.title} readOnly /></label>
                <label>
                  날짜
                  <input value={todo.due_date ? dueDateFormatter.format(new Date(todo.due_date)) : '날짜 미지정'} readOnly />
                </label>
                <label className="task-registration-details">
                  상세내용
                  <textarea value={todo.description?.trim() ? todo.description : '상세 내용 없음'} rows={5} readOnly />
                </label>
                <label>완료 여부<input value={todo.is_completed ? '완료' : '미완료'} readOnly /></label>
                {todo.is_important && <p className="important-task-star">★ 핵심 업무</p>}
                <label>
                  완료 일시
                  <input value={todo.completed_at ? completedAtFormatter.format(new Date(todo.completed_at)) : '완료 일시 없음'} readOnly />
                </label>
              </>
            ) : query.status === 'error' ? (
              <p className="task-registration-details" role="alert">{query.message}</p>
            ) : (
              <p className="task-registration-details" role="status">
                {query.status === 'loading' ? '할 일을 불러오는 중이에요.' : '할 일을 찾을 수 없어요.'}
              </p>
            )}
            <div className="task-registration-actions task-details-actions">
              {isEditing && todo ? (
                <>
                  <button type="button" className="more-button" disabled={isPending}
                    onClick={() => setIsEditing(false)}>취소</button>
                  <button type="submit" className="more-button" disabled={isPending}>저장</button>
                </>
              ) : (
                <>
                  {todo && (
                    <>
                      <button type="button" className="more-button" disabled={isPending}
                        onClick={() => setIsEditing(true)}>수정</button>
                      <button type="button" className="more-button" disabled={isPending}
                        onClick={changeCompletion}>{todo.is_completed ? '미완료로 변경' : '완료'}</button>
                      <button type="button" className="more-button" disabled={isPending} onClick={removeTodo}>삭제</button>
                    </>
                  )}
                  <a className="more-button" href="?view=tasks">목록으로</a>
                </>
              )}
            </div>
          </form>
        </section>
      </main>
    </>
  )
}

export function TaskRegistrationDetailsPage({ todoId }: { todoId: string | null }) {
  if (todoId !== null) return <StoredTaskDetails key={todoId} id={todoId} />

  return (
    <>
      <Header activeMenu="tasks" />
      <main className="shell dashboard browse-page">
        <div className="summary-title">
          <span className="icon-box pink"><Icon name="tasks" /></span>
          <h1>할 일 등록</h1>
        </div>

        <div className="task-group-grid">
          {taskGroups.map(({ id, title, items }) => (
            <section key={id} className={`card task-registration-card task-group task-group--${id}`} aria-labelledby={`task-group-${id}`}>
              <h2 id={`task-group-${id}`} className="task-registration-heading">{title}</h2>
              <div className="task-registration-fields task-group-fields">
                {items.map((item, index) => (
                  <div key={item} className="task-group-row">
                    <input type="text" defaultValue={item} aria-label={`${title} ${index + 1}번 항목`} />
                    <button type="button" className="task-group-remove" aria-label={`${title} ${index + 1}번 항목 제거`} disabled>
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                ))}
                <button type="button" className="task-group-add" aria-label={`${title} 항목 추가`} disabled>
                  <Icon name="plus" /> 항목 추가
                </button>
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  )
}
