import { useRef, useState, type FormEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, taskCategories } from '../data/home'
import { shareSamples } from '../data/taskCategorySamples'
import './BrowsePages.css'
import './TaskRegistrationPage.css'
import './TaskRegistrationDetailsPage.css'
import './SharePage.css'

const shareCards = taskCategories.filter((category) => category.id === 'shared' || category.id === 'projects')
const partnerDeletionSample = '회의 일정 초안'

type ShareItem = {
  id: number
  category: string
  title: string
  date: string
  details: string
}

export function SharePage() {
  const [items, setItems] = useState<ShareItem[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [deletedItems, setDeletedItems] = useState<ShareItem[]>([])
  const nextItemId = useRef(0)

  function addItem(event: FormEvent<HTMLFormElement>, category: string) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const title = String(data.get('title')).trim()
    const titleInput = form.elements.namedItem('title') as HTMLInputElement

    if (!title) {
      titleInput.setCustomValidity('제목을 입력해 주세요.')
      titleInput.reportValidity()
      return
    }

    const item = {
      id: nextItemId.current++,
      category,
      title,
      date: String(data.get('date')),
      details: String(data.get('details')).trim(),
    }
    setItems((previous) => [...previous, item])
  }

  function selectItem(id: number, checked: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function deleteSelectedItems() {
    if (selectedIds.size === 0 || !window.confirm('삭제할까요?')) return

    const removedItems = items.filter(({ id }) => selectedIds.has(id))
    setDeletedItems((previous) => [...removedItems, ...previous])
    setItems((previous) => previous.filter(({ id }) => !selectedIds.has(id)))
    setSelectedIds(new Set())
  }

  return (
    <>
      <Header activeMenu="share" />
      <main className="shell dashboard browse-page">
        <div className="share-page-heading">
          <div className="summary-title">
            <span className="icon-box diary"><Icon name="users" /></span>
            <h1>공유</h1>
          </div>
          <div className="share-page-actions">
            <a className="summary-title more-button" href="?view=shared-calendar">
              <Icon name="calendar" />
              공유캘린더
            </a>
            <a className="summary-title more-button share-task-list-link" href="?view=tasks&category=shared">
              <Icon name="tasks" />
              공유업무목록
            </a>
          </div>
        </div>

        <div className="task-group-grid">
          {shareCards.map(({ id, title, tone }) => (
            <section key={id} className="card task-registration-card share-card" data-tone={tone} aria-labelledby={`share-${id}`}>
              <div className="task-registration-heading share-card-heading">
                <h2 id={`share-${id}`}>{title}</h2>
                <button className="share-card-add-icon" type="submit" form={`share-form-${id}`} aria-label={`${title} 항목 추가`}>
                  <Icon name="plus" />
                </button>
              </div>
              <form id={`share-form-${id}`} className="task-registration-fields share-card-fields" onSubmit={(event) => addItem(event, title)}>
                <label>
                  제목
                  <input name="title" type="text" defaultValue={shareSamples[id].title} required onInput={(event) => event.currentTarget.setCustomValidity('')} />
                </label>
                <label>
                  날짜
                  <input name="date" type="date" defaultValue={sampleDate} />
                </label>
                <label>
                  상세내용
                  <textarea name="details" rows={4} defaultValue={shareSamples[id].details} />
                </label>
                <button className="task-group-add" type="submit" aria-label={`${title} 항목 추가`}>
                  <Icon name="plus" /> 항목 추가
                </button>
              </form>
            </section>
          ))}

          <section className="card task-registration-card share-card share-list" data-tone="yellow" aria-labelledby="share-list">
            <div className="task-registration-heading share-card-heading">
              <h2 id="share-list">목록</h2>
              <button className="more-button share-list-delete" type="button" disabled={selectedIds.size === 0} onClick={deleteSelectedItems}>
                삭제
              </button>
            </div>
            <div className="task-registration-fields share-card-fields" aria-live="polite">
              {items.length === 0 ? (
                <p className="share-list-empty">추가한 항목이 없습니다.</p>
              ) : (
                <ul className="share-list-items">
                  {items.map(({ id, category, title, date, details }) => (
                    <li key={id}>
                      <div className="share-list-item-heading">
                        <input
                          type="checkbox"
                          aria-label={`${category} ${title} 선택`}
                          checked={selectedIds.has(id)}
                          onChange={(event) => selectItem(id, event.currentTarget.checked)}
                        />
                        <h3>{title}</h3>
                      </div>
                      <p className="share-list-meta">
                        {category}
                        {date && <time dateTime={date}>{date}</time>}
                      </p>
                      {details && <p className="share-list-details">{details}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <details className="task-registration-fields share-deletion-history">
              <summary>삭제 내역</summary>
              <div className="share-deletion-groups">
                <section>
                  <h3>내가 삭제한 항목</h3>
                  {deletedItems.length === 0 ? (
                    <p>삭제한 항목이 없습니다.</p>
                  ) : (
                    <ul>
                      {deletedItems.map(({ id, category, title }) => (
                        <li key={id}>{title} ({category})</li>
                      ))}
                    </ul>
                  )}
                </section>
                <section>
                  <h3>공유 상대가 삭제한 항목 (예시)</h3>
                  <ul>
                    <li>{partnerDeletionSample}</li>
                  </ul>
                </section>
              </div>
            </details>
          </section>

          <section className="card task-registration-card share-card share-notes" data-tone="yellow" aria-labelledby="share-notes">
            <div className="task-registration-heading share-card-heading">
              <h2 id="share-notes">비고</h2>
            </div>
            <div className="task-registration-fields share-card-fields">
              <textarea rows={4} aria-labelledby="share-notes" defaultValue="회의 전에 검토할 자료를 정리합니다." />
            </div>
          </section>
          <button className="more-button share-save" type="button" disabled>저장</button>
        </div>
      </main>
    </>
  )
}
