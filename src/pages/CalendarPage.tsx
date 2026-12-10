import { useContext, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import {
  calendarToday, monthDate, personalEntries, personalTypes, sharedCalendars, sharedTypes,
  type CalendarEntry,
} from '../data/calendar'
import { AuthUserContext } from '../data/authUser'
import { ImportantTaskCheckbox } from '../components/ImportantTaskCheckbox'
import { useCompletedDiaries } from '../data/diaryEntries'
import { inSharedTaskCategory, useSharedTasks } from '../data/sharedTasks'
import { taskListHref } from '../data/taskPeriods'
import { saveTodoDetails, sortTodosByDueDate, useTodoMutation, useTodos } from '../data/todos'
import { useKoreanHolidays } from '../data/useKoreanHolidays'
import './BrowsePages.css'
import './CalendarPage.css'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' })
type EntryTypes = Record<string, { label: string; tone: string; shared?: boolean }>
const personalViewTypes: EntryTypes = {
  ...personalTypes,
  work: { ...sharedTypes.work, label: '공유 일정 및 업무', shared: true },
  project: { ...sharedTypes.project, label: '프로젝트 진행사항 정리', shared: true },
}
type ScheduleDraft = { id?: string; title: string; type: string; start: string; end: string; description?: string; important?: boolean }
type CalendarRecord = CalendarEntry & { completed?: boolean; description?: string | null; readOnly?: boolean; important?: boolean }

function inputDate(value: number) {
  const date = new Date(value)
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-')
}

function dateLabel(start: number, end = start) {
  return start === end ? dateFormat.format(start) : dateFormat.formatRange(start, end)
}

function overlaps(entry: CalendarEntry, start: number, end = start) {
  return entry.start <= end && entry.end >= start
}

function getWeeks(month: Date) {
  const firstWeekday = monthDate(month, 1).getDay()
  const lastDay = monthDate(month, 1)
  lastDay.setMonth(lastDay.getMonth() + 1, 0)

  return Array.from({ length: Math.ceil((firstWeekday + lastDay.getDate()) / 7) }, (_, week) =>
    weekdays.map((_, column) => monthDate(month, week * 7 + column - firstWeekday + 1)),
  )
}

function Legend({ types }: { types: EntryTypes }) {
  return <ul className="calendar-legend">
    {Object.values(types).map(({ label, tone, shared }) => (
      <li key={label}><span className="calendar-dot" data-tone={tone} data-shared={shared} />{label}</li>
    ))}
  </ul>
}

function AddButton({ children, onClick }: { children: string; onClick: () => void }) {
  return <button type="button" className="calendar-button calendar-primary" onClick={onClick}>
    <Icon name="plus" />{children}
  </button>
}

function RecordList({ entries, types, activeId, onSelect }: {
  entries: CalendarRecord[]
  types: EntryTypes
  activeId: string | null
  onSelect: (entry: CalendarRecord) => void
}) {
  if (!entries.length) return <p className="empty-message">선택한 날짜에 기록이 없습니다.</p>

  return <ul className="calendar-records">
    {entries.map(entry => (
      <li key={entry.id}>
        <button type="button" className="calendar-record" data-tone={types[entry.type].tone}
          aria-pressed={activeId === entry.id} onClick={() => onSelect(entry)}>
          <span>
            {types[entry.type].label}
            {entry.completed !== undefined && (entry.completed ? ' · 완료' : ' · 미완료')}
          </span>
          <strong>{entry.title}</strong>
          {entry.description?.trim() && <small>{entry.description}</small>}
          <small>{dateLabel(entry.start, entry.end)}</small>
        </button>
      </li>
    ))}
  </ul>
}

function SharedWeek({ days, entries, renderDay, onEvent, onMore }: {
  days: Date[]
  entries: CalendarRecord[]
  renderDay: (day: Date) => React.ReactNode
  onEvent: (day: Date, entry: CalendarRecord) => void
  onMore: (day: Date) => void
}) {
  const laneEnds = Array<number>(3).fill(-1)
  const hiddenCounts = days.map(() => 0)
  const bars = entries
    .filter(entry => overlaps(entry, +days[0], +days[6]))
    .sort((a, b) => a.start - b.start || b.end - a.end)
    .map(entry => {
      const first = days.findIndex(day => +day >= entry.start)
      const last = days.findLastIndex(day => +day <= entry.end)
      const lane = laneEnds.findIndex(end => end < first)

      if (lane === -1) {
        for (let column = first; column <= last; column++) hiddenCounts[column]++
        return null
      }

      laneEnds[lane] = last
      return <button key={entry.id} type="button" className="calendar-bar"
        data-tone={(sharedTypes as EntryTypes)[entry.type].tone}
        style={{ gridColumn: `${first + 1} / ${last + 2}`, gridRow: lane + 2 }}
        title={`${entry.title} · ${dateLabel(entry.start, entry.end)}`}
        onClick={() => onEvent(days[first], entry)}>{entry.title}</button>
    })

  return <div className="calendar-week calendar-month-week">
    {days.map((day, index) => (
      <div key={+day} className="calendar-month-cell" style={{ gridColumn: index + 1 }}>
        {renderDay(day)}
      </div>
    ))}
    {bars}
    {days.map((day, index) => hiddenCounts[index] > 0 && (
      <button key={+day} type="button" className="calendar-more" style={{ gridColumn: index + 1 }}
        aria-label={`${dateLabel(+day)} 일정 ${hiddenCounts[index]}개 더보기`}
        onClick={() => onMore(day)}>+{hiddenCounts[index]} 더보기</button>
    ))}
  </div>
}

export function CalendarPage({ shared = false }: { shared?: boolean }) {
  const userId = useContext(AuthUserContext)?.id
  const [isShared, setIsShared] = useState(shared)
  const todoQuery = useTodos(!isShared, { live: true })
  const sharedQuery = useSharedTasks(true, true)
  const savedDiaries = useCompletedDiaries(!isShared)
  const { isPending: isSavingTodo, run: runTodoMutation } = useTodoMutation()
  const [month, setMonth] = useState(calendarToday)
  const [selected, setSelected] = useState(+calendarToday)
  const [rangeMode, setRangeMode] = useState(false)
  const [choosingEnd, setChoosingEnd] = useState(false)
  const [rangeEnd, setRangeEnd] = useState<number | null>(null)
  const [sharedDay, setSharedDay] = useState<number | null>(null)
  const [calendarIndex, setCalendarIndex] = useState(0)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [calendarEntries, setCalendarEntries] = useState<CalendarEntry[][]>(
    () => [personalEntries, ...sharedCalendars.map(() => [])],
  )
  const [editor, setEditor] = useState<ScheduleDraft | null>(null)
  const [drafts, setDrafts] = useState<Record<string, ScheduleDraft>>({})
  const [feedback, setFeedback] = useState('')
  const [editorError, setEditorError] = useState('')
  const [confirmationError, setConfirmationError] = useState('')
  const saveConfirmation = useRef<HTMLDialogElement>(null)
  const sharedMembersDialog = useRef<HTMLDialogElement>(null)
  const nextEntryId = useRef(0)
  const calendarKey = isShared ? calendarIndex + 1 : 0
  const todos: CalendarRecord[] = !isShared && todoQuery.status === 'ready'
    ? todoQuery.data.flatMap(todo => {
      if (!todo.due_date) return []
      const day = +new Date(`${todo.due_date}T00:00:00`)
      if (!Number.isFinite(day)) return []
      return [{
        id: todo.id,
        title: todo.title,
        type: 'task',
        start: day,
        end: day,
        completed: todo.is_completed,
        important: todo.is_important,
        description: todo.description,
      }]
    })
    : []
  const diaryEntries: CalendarRecord[] = (savedDiaries ?? []).flatMap(diary => {
    const day = +new Date(`${diary.date}T00:00:00`)
    if (!Number.isFinite(day)) return []

    const description = [diary.emotion_diary, diary.gratitude_diary].filter(Boolean).join('\n')
    const title = description.split('\n')[0] || '일기'
    return [{
      id: `diary-${diary.id}`,
      type: 'diary',
      title,
      start: day,
      end: day,
      description: description === title ? undefined : description,
    }]
  })
  const sharedTaskRecords: CalendarRecord[] = sharedQuery.status === 'ready'
    ? sharedQuery.rows.flatMap(row => {
      if (!row.date) return []
      const day = +new Date(`${row.date}T00:00:00`)
      if (!Number.isFinite(day)) return []
      const type = inSharedTaskCategory(row, 'projects') ? 'project'
        : inSharedTaskCategory(row, 'shared') ? 'work' : null
      if (!type) return []
      return [{
        id: `shared-task-${row.id}`,
        title: row.title,
        type,
        start: day,
        end: day,
        description: row.content,
        readOnly: true,
      }]
    })
    : []
  const entries: CalendarRecord[] = isShared
    ? [...calendarEntries[calendarKey], ...sharedTaskRecords]
    : [...calendarEntries[0], ...todos, ...diaryEntries, ...sharedTaskRecords]
  const currentCalendar = sharedCalendars[calendarIndex]
  const start = Math.min(selected, rangeEnd ?? selected)
  const end = Math.max(selected, rangeEnd ?? selected)
  const weeks = getWeeks(month)
  const holidays = useKoreanHolidays(month, weeks)
  const sharedDayEntries = sharedDay === null ? [] : entries.filter(entry => overlaps(entry, sharedDay))
  const selectedEntries = isShared ? [] : entries.filter(entry => overlaps(entry, start, end))
  const isEditingTodo = !isShared && editor?.type === 'task'

  function draftKey(id?: string) {
    return `${calendarKey}:${id ?? 'new'}`
  }

  function openEditor(entry?: CalendarRecord) {
    const selectedDay = isShared ? sharedDay : start
    const monthStart = +monthDate(month, 1)
    const nextMonthStart = +new Date(month.getFullYear(), month.getMonth() + 1, 1)
    const inMonth = selectedDay !== null && selectedDay >= monthStart && selectedDay < nextMonthStart
    const defaultStart = inMonth ? selectedDay : monthStart
    setEditor(drafts[draftKey(entry?.id)] ?? {
      id: entry?.id,
      title: entry?.title ?? '',
      type: entry?.type ?? (isShared ? 'project' : 'event'),
      start: inputDate(entry?.start ?? defaultStart),
      end: inputDate(entry?.end ?? (!isShared && inMonth ? end : defaultStart)),
      description: entry?.description ?? '',
      important: entry?.important,
    })
    setActiveId(entry?.id ?? null)
    setEditorError('')
    setFeedback('')
  }

  function selectRecord(entry: CalendarRecord) {
    if (entry.readOnly) {
      closeEditor()
      setActiveId(entry.id)
    } else if (isShared || entry.type === 'event' || entry.type === 'task') openEditor(entry)
    else setActiveId(entry.id)
  }

  function closeEditor(message = '') {
    setEditor(null)
    setEditorError('')
    setFeedback(message)
  }

  function clearDraft(id?: string) {
    setDrafts(previous => {
      const next = { ...previous }
      delete next[draftKey(id)]
      return next
    })
  }

  function updateEntries(update: (list: CalendarEntry[]) => CalendarEntry[], id?: string) {
    setCalendarEntries(previous => previous.map((list, index) => index === calendarKey ? update(list) : list))
    clearDraft(id)
  }

  function saveSchedule() {
    if (!editor) return
    const title = editor.title.trim()
    if (isEditingTodo) {
      if (!title) {
        setEditorError('일정 제목을 입력해 주세요.')
        return
      }
      setEditorError('')
      setConfirmationError('')
      saveConfirmation.current?.showModal()
      return
    }
    const startDate = +new Date(`${editor.start}T00:00:00`)
    const endDate = +new Date(`${editor.end}T00:00:00`)
    if (!title || !Number.isFinite(startDate) || !Number.isFinite(endDate) || startDate > endDate) {
      setEditorError(!title ? '일정 제목을 입력해 주세요.' : '시작일과 종료일을 확인해 주세요.')
      return
    }
    const entry = { id: editor.id ?? `added-${nextEntryId.current++}`, title, type: editor.type, start: startDate, end: endDate }
    updateEntries(list => editor.id ? list.map(item => item.id === entry.id ? entry : item) : [...list, entry], editor.id)
    setMonth(new Date(startDate))
    if (isShared) setSharedDay(startDate)
    else {
      setSelected(startDate)
      setRangeEnd(null)
      setChoosingEnd(false)
    }
    setActiveId(entry.id)
    closeEditor('일정을 저장했습니다.')
  }

  function confirmTodoSave() {
    if (!isEditingTodo || !editor?.id || isSavingTodo) return
    const id = editor.id
    const fields = new FormData()
    fields.set('title', editor.title)
    fields.set('date', editor.start)
    fields.set('description', editor.description ?? '')
    const previousImportant = todoQuery.status === 'ready'
      ? todoQuery.data.find((todo) => todo.id === id)?.is_important : undefined
    if (editor.important ?? previousImportant) fields.set('is_important', 'on')
    setConfirmationError('')

    void runTodoMutation(async () => {
      const saved = await saveTodoDetails(userId, id, fields, previousImportant)
      todoQuery.updateData(rows => sortTodosByDueDate([...rows.filter(row => row.id !== id), saved]), [saved])

      if (saved.due_date) {
        const day = new Date(`${saved.due_date}T00:00:00`)
        setMonth(day)
        setSelected(+day)
        setRangeEnd(null)
        setChoosingEnd(false)
      }
      setActiveId(saved.due_date ? saved.id : null)
      clearDraft(id)
      saveConfirmation.current?.close()
      closeEditor('일정을 저장했습니다.')
    }, setConfirmationError)
  }

  function deleteSchedule() {
    if (!editor?.id || isEditingTodo) return
    updateEntries(list => list.filter(entry => entry.id !== editor.id), editor.id)
    setActiveId(null)
    closeEditor('일정을 삭제했습니다.')
  }

  function saveDraft() {
    if (!editor) return
    setDrafts(previous => ({ ...previous, [draftKey(editor.id)]: editor }))
    closeEditor(editor.id
      ? '임시저장했습니다. 해당 일정을 다시 누르면 이어서 편집할 수 있습니다.'
      : '임시저장했습니다. 일정 추가 버튼을 다시 누르면 이어서 편집할 수 있습니다.')
  }

  function selectSharedDay(day: Date, entry?: CalendarRecord) {
    setSharedDay(+day)
    if (entry) selectRecord(entry)
    else setActiveId(null)
  }

  function selectDay(day: Date) {
    if (day.getMonth() !== month.getMonth()) setMonth(day)
    if (isShared) {
      selectSharedDay(day)
      return
    }

    setActiveId(null)
    if (rangeMode && choosingEnd) {
      setRangeEnd(+day)
      setChoosingEnd(false)
    } else {
      setSelected(+day)
      setRangeEnd(null)
      setChoosingEnd(rangeMode)
    }
  }

  function setSelectionMode(nextRangeMode: boolean) {
    if (nextRangeMode === rangeMode) return
    setRangeMode(nextRangeMode)
    setRangeEnd(null)
    setChoosingEnd(false)
    setActiveId(null)
  }

  function switchCalendar(nextShared: boolean) {
    if (isShared === nextShared) return
    closeEditor()
    setIsShared(nextShared)
    setActiveId(null)
  }

  function moveMonth(offset: number) {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + offset, 1)
    setMonth(nextMonth)
    if (!isShared) {
      setSelected(+nextMonth)
      setRangeEnd(null)
      setChoosingEnd(false)
    }
    setSharedDay(null)
    setActiveId(null)
  }

  function goToToday() {
    setMonth(calendarToday)
    setSelected(+calendarToday)
    setRangeEnd(null)
    setChoosingEnd(false)
    setSharedDay(+calendarToday)
    setActiveId(null)
  }

  function renderDay(day: Date) {
    const value = +day
    const holidayNames = holidays.get(inputDate(value)) ?? []
    const inSelection = isShared ? value === sharedDay : value >= start && value <= end
    const endpoint = isShared ? inSelection : value === start || value === end
    const types = isShared ? [] : [...new Set(
      entries.filter(entry => overlaps(entry, value)).map(entry => entry.type),
    )]

    return <button type="button" className="calendar-day"
      data-weekday={day.getDay()} data-outside={day.getMonth() !== month.getMonth()}
      data-holiday={holidayNames.length > 0 || undefined}
      data-selection={endpoint ? 'end' : inSelection ? 'middle' : undefined}
      aria-label={[dateLabel(value), ...holidayNames, ...types.map(type => personalViewTypes[type].label)].join(', ')}
      aria-current={value === +calendarToday ? 'date' : undefined}
      aria-pressed={inSelection} onClick={() => selectDay(day)}>
      <span className="calendar-day-number">{day.getDate()}</span>
      {holidayNames.length > 0 && <span className="calendar-holidays">
        {holidayNames.map(name => <span key={name}>{name}</span>)}
      </span>}
      {!isShared && <span className="calendar-day-dots" aria-hidden="true">
        {types.map(type => <span key={type} className="calendar-dot" data-tone={personalViewTypes[type].tone}
          data-shared={personalViewTypes[type].shared} />)}
      </span>}
    </button>
  }

  const monthControls = <div className="calendar-month-controls">
    <button type="button" className="calendar-button calendar-previous" aria-label="이전 달"
      onClick={() => moveMonth(-1)}><Icon name="chevronRight" /></button>
    <h2 aria-live="polite">{month.getFullYear()}년 {month.getMonth() + 1}월</h2>
    <button type="button" className="calendar-button" aria-label="다음 달"
      onClick={() => moveMonth(1)}><Icon name="chevronRight" /></button>
    <button type="button" className="calendar-button" onClick={goToToday}>오늘</button>
  </div>

  const weekdayRow = <div className="calendar-week calendar-weekdays">
    {weekdays.map((day, index) => <span key={day} data-weekday={index}>{day}</span>)}
  </div>

  return <>
    <Header activeMenu="calendar" />
    <main className="shell dashboard browse-page calendar-page">
      <div className="calendar-heading">
        <div className="summary-title">
          <span className="icon-box tasks"><Icon name="calendar" /></span>
          <h1>캘린더</h1>
          {!isShared && <a className="calendar-button" href={taskListHref}>할 일</a>}
        </div>
        <div className="calendar-switch calendar-view-switch" role="group" aria-label="캘린더 전환">
          <button type="button" className="calendar-button" data-view="personal"
            aria-pressed={!isShared} onClick={() => switchCalendar(false)}>개인 캘린더</button>
          <span className="calendar-view-separator" aria-hidden="true">/</span>
          <button type="button" className="calendar-button" data-view="shared"
            aria-pressed={isShared} onClick={() => switchCalendar(true)}>공유 캘린더</button>
          {isShared && <a className="calendar-button" href="?view=share">공유 페이지 이동</a>}
        </div>
      </div>

      {isShared ? <section className="card calendar-card">
        <div className="calendar-shared-toolbar">
          <select className="calendar-button" aria-label="공유 캘린더 선택" value={calendarIndex}
            onChange={event => { closeEditor(); setCalendarIndex(Number(event.target.value)); setActiveId(null) }}>
            {sharedCalendars.map((calendar, index) => <option key={calendar.name} value={index}>{calendar.name}</option>)}
          </select>
          {monthControls}
          <AddButton onClick={() => openEditor()}>일정 추가</AddButton>
        </div>
        <div className="calendar-shared-info">
          <Legend types={sharedTypes} />
          <button type="button" className="calendar-button calendar-members-button" aria-haspopup="dialog"
            onClick={() => sharedMembersDialog.current?.showModal()}>
            <Icon name="users" /> 공유 멤버 {currentCalendar.memberNames.length}명
          </button>
        </div>
        <div className="calendar-scroll">
          <div className="calendar-month-grid calendar-shared-grid">
            {weekdayRow}
            {weeks.map(days => <SharedWeek key={+days[0]} days={days} entries={entries}
              renderDay={renderDay} onEvent={selectSharedDay} onMore={selectSharedDay} />)}
          </div>
        </div>
        {sharedQuery.status === 'loading' && (
          <p className="empty-message" role="status">공유 업무를 불러오는 중이에요.</p>
        )}
        {sharedQuery.status === 'error' && <p className="empty-message" role="alert">{sharedQuery.message}</p>}
        {sharedQuery.status === 'ready' && sharedDay === null &&
          !entries.some(entry => overlaps(entry, +monthDate(month, 1), +new Date(month.getFullYear(), month.getMonth() + 1, 0))) && (
            <p className="empty-message">이번 달에는 표시할 일정이 없습니다.</p>
          )}
        {sharedDay !== null && <section className="calendar-shared-records" aria-label="선택한 날짜의 일정">
          <h2>{dateLabel(sharedDay)}</h2>
          {(sharedDayEntries.length > 0 || sharedQuery.status === 'ready') && (
            <RecordList entries={sharedDayEntries} types={sharedTypes} activeId={activeId} onSelect={selectRecord} />
          )}
        </section>}
      </section> : <div className="calendar-personal">
        <section className="card calendar-card" aria-label="개인 월별 달력">
          {monthControls}
          <div className="calendar-personal-toolbar">
            <div className="calendar-switch" role="group" aria-label="날짜 선택 방식">
              <button type="button" className="calendar-button" aria-pressed={!rangeMode}
                onClick={() => setSelectionMode(false)}>하루 선택</button>
              <button type="button" className="calendar-button" aria-pressed={rangeMode}
                onClick={() => setSelectionMode(true)}>기간 선택</button>
            </div>
            <Legend types={personalViewTypes} />
          </div>
          <div className="calendar-month-grid">
            {weekdayRow}
            {weeks.map(days => <div key={+days[0]} className="calendar-week calendar-month-week">
              {days.map(day => <div key={+day} className="calendar-month-cell">{renderDay(day)}</div>)}
            </div>)}
          </div>
        </section>
        <section className="card calendar-card calendar-personal-records" aria-labelledby="calendar-records-title">
          <div>
            <h2 id="calendar-records-title">선택한 기록</h2>
            <p aria-live="polite">{dateLabel(start, end)}</p>
            {rangeMode && rangeEnd === null && <p>{choosingEnd ? '종료일' : '시작일'}을 선택해 주세요.</p>}
          </div>
          {(selectedEntries.length > 0 || (todoQuery.status === 'ready' && sharedQuery.status === 'ready')) && (
            <RecordList entries={selectedEntries}
              types={personalViewTypes} activeId={activeId} onSelect={selectRecord} />
          )}
          {todoQuery.status === 'loading' && (
            <p className="empty-message" role="status">할 일을 불러오는 중이에요.</p>
          )}
          {todoQuery.status === 'error' && <p className="empty-message" role="alert">{todoQuery.message}</p>}
          {sharedQuery.status === 'loading' && (
            <p className="empty-message" role="status">공유 업무를 불러오는 중이에요.</p>
          )}
          {sharedQuery.status === 'error' && <p className="empty-message" role="alert">{sharedQuery.message}</p>}
          {savedDiaries === null && <p className="empty-message" role="alert">저장된 일기를 불러올 수 없습니다.</p>}
          {todoQuery.status === 'ready' && selectedEntries.some(entry => !entry.readOnly) &&
            !selectedEntries.some(entry => entry.type === 'task') && (
              <p className="empty-message">선택한 날짜에 할 일이 없어요.</p>
            )}
          <AddButton onClick={() => openEditor()}>개인 일정 추가</AddButton>
        </section>
      </div>}

      <form onSubmit={event => { event.preventDefault(); saveSchedule() }}>
        {editor && <section key={editor.id ?? 'new'} className="card calendar-card calendar-editor"
          aria-labelledby="calendar-editor-title">
          <h2 id="calendar-editor-title">{editor.id ? '일정 수정' : '일정 추가'}</h2>
          <label>제목
            <input autoFocus required value={editor.title}
              onChange={event => setEditor({ ...editor, title: event.target.value })} />
          </label>
          {isShared && <label>유형
            <select value={editor.type} onChange={event => setEditor({ ...editor, type: event.target.value })}>
              {Object.entries(sharedTypes).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>}
          {isEditingTodo ? (
            <>
              <label>수행 날짜
                <input type="date" value={editor.start}
                  onChange={event => setEditor({ ...editor, start: event.target.value })} />
              </label>
              <label>상세 내용
                <textarea rows={4} value={editor.description ?? ''}
                  onChange={event => setEditor({ ...editor, description: event.target.value })} />
              </label>
              <ImportantTaskCheckbox checked={editor.important ?? (todoQuery.status === 'ready' &&
                Boolean(todoQuery.data.find((todo) => todo.id === editor.id)?.is_important))}
                onChange={(important) => setEditor({ ...editor, important })} />
            </>
          ) : <div className="calendar-editor-dates">
            <label>시작일
              <input type="date" required value={editor.start} onChange={event => {
                const value = event.target.value
                setEditor({ ...editor, start: value, end: editor.end < value ? value : editor.end })
              }} />
            </label>
            <label>종료일
              <input type="date" required min={editor.start} value={editor.end}
                onChange={event => setEditor({ ...editor, end: event.target.value })} />
            </label>
          </div>}
          {editorError && <p role="alert">{editorError}</p>}
        </section>}
        <div className="calendar-footer" role="group" aria-label="일정 관리">
          <button type="button" className="calendar-button calendar-delete" disabled={!editor?.id || isEditingTodo} onClick={deleteSchedule}>삭제</button>
          <button type="button" className="calendar-button" disabled={!editor} onClick={() => closeEditor('편집을 취소했습니다.')}>취소</button>
          <button type="button" className="calendar-button" disabled={!editor} onClick={saveDraft}>임시저장</button>
          <button type="submit" className="calendar-button calendar-primary" disabled={!editor}>저장</button>
        </div>
        <p className="calendar-feedback" role="status">{feedback}</p>
      </form>
      {isShared && <dialog ref={sharedMembersDialog} className="card calendar-card calendar-dialog"
        aria-labelledby="calendar-shared-members-title">
        <h2 id="calendar-shared-members-title">{currentCalendar.name} 공유 멤버</h2>
        {currentCalendar.memberNames.length > 0 ? (
          <ul>{currentCalendar.memberNames.map(name => <li key={name}>{name}</li>)}</ul>
        ) : <p>등록된 공유 멤버 이름이 없습니다.</p>}
        <div className="calendar-footer">
          <button type="button" className="calendar-button" autoFocus
            onClick={() => sharedMembersDialog.current?.close()}>닫기</button>
        </div>
      </dialog>}
      {!isShared && <dialog ref={saveConfirmation} className="card calendar-card calendar-dialog calendar-save-dialog"
        aria-labelledby="calendar-save-confirmation-title" aria-busy={isSavingTodo}
        onCancel={event => { if (isSavingTodo) event.preventDefault() }}>
        <h2 id="calendar-save-confirmation-title">저장하시겠습니까?</h2>
        {confirmationError && <p role="alert">{confirmationError}</p>}
        <div className="calendar-footer">
          <button type="button" className="calendar-button" autoFocus disabled={isSavingTodo}
            onClick={() => saveConfirmation.current?.close()}>취소</button>
          <button type="button" className="calendar-button calendar-primary" disabled={isSavingTodo}
            onClick={confirmTodoSave}>확인</button>
        </div>
      </dialog>}
    </main>
  </>
}
