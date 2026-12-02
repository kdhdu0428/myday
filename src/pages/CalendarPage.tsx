import { useState } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import {
  calendarToday, monthDate, personalEntries, personalTypes, sharedCalendars, sharedTypes,
  type CalendarEntry,
} from '../data/calendar'
import './BrowsePages.css'
import './CalendarPage.css'

const weekdays = ['일', '월', '화', '수', '목', '금', '토']
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' })
type EntryTypes = Record<string, { label: string; tone: string }>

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
    {Object.values(types).map(({ label, tone }) => (
      <li key={label}><span className="calendar-dot" data-tone={tone} />{label}</li>
    ))}
  </ul>
}

function AddButton({ children }: { children: string }) {
  return <button type="button" className="calendar-button calendar-primary" disabled>
    <Icon name="plus" />{children}
  </button>
}

function RecordList({ entries, types, activeId, onSelect }: {
  entries: CalendarEntry[]
  types: EntryTypes
  activeId: string | null
  onSelect: (entry: CalendarEntry) => void
}) {
  if (!entries.length) return <p className="empty-message">선택한 날짜에 기록이 없습니다.</p>

  return <ul className="calendar-records">
    {entries.map(entry => (
      <li key={entry.id}>
        <button type="button" className="calendar-record" data-tone={types[entry.type].tone}
          aria-pressed={activeId === entry.id} onClick={() => onSelect(entry)}>
          <span>{types[entry.type].label}</span>
          <strong>{entry.title}</strong>
          <small>{dateLabel(entry.start, entry.end)}</small>
        </button>
      </li>
    ))}
  </ul>
}

function SharedWeek({ days, entries, renderDay, onEvent, onMore }: {
  days: Date[]
  entries: CalendarEntry<keyof typeof sharedTypes>[]
  renderDay: (day: Date) => React.ReactNode
  onEvent: (day: Date, entry: CalendarEntry) => void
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
        data-tone={sharedTypes[entry.type].tone}
        style={{ gridColumn: `${first + 1} / ${last + 2}`, gridRow: lane + 2 }}
        title={`${entry.title} · ${dateLabel(entry.start, entry.end)}`}
        onClick={() => onEvent(days[first], entry)}>{entry.title}</button>
    })

  return <div className="calendar-week calendar-shared-week">
    {days.map((day, index) => (
      <div key={+day} className="calendar-shared-cell" style={{ gridColumn: index + 1 }}>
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
  const [isShared, setIsShared] = useState(shared)
  const [month, setMonth] = useState(calendarToday)
  const [selected, setSelected] = useState(+calendarToday)
  const [rangeMode, setRangeMode] = useState(false)
  const [choosingEnd, setChoosingEnd] = useState(false)
  const [rangeEnd, setRangeEnd] = useState<number | null>(null)
  const [sharedDay, setSharedDay] = useState<number | null>(null)
  const [calendarIndex, setCalendarIndex] = useState(0)
  const [activeId, setActiveId] = useState<string | null>(null)
  const currentCalendar = sharedCalendars[calendarIndex]
  const start = Math.min(selected, rangeEnd ?? selected)
  const end = Math.max(selected, rangeEnd ?? selected)
  const weeks = getWeeks(month)

  function selectSharedDay(day: Date, entry?: CalendarEntry) {
    setSharedDay(+day)
    setActiveId(entry?.id ?? null)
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

  function moveMonth(offset: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1))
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
    const inSelection = isShared ? value === sharedDay : value >= start && value <= end
    const endpoint = isShared ? inSelection : value === start || value === end
    const types = isShared ? [] : [...new Set(
      personalEntries.filter(entry => overlaps(entry, value)).map(entry => entry.type),
    )]

    return <button type="button" className="calendar-day"
      data-weekday={day.getDay()} data-outside={day.getMonth() !== month.getMonth()}
      data-selection={endpoint ? 'end' : inSelection ? 'middle' : undefined}
      aria-label={[dateLabel(value), ...types.map(type => personalTypes[type].label)].join(', ')}
      aria-current={value === +calendarToday ? 'date' : undefined}
      aria-pressed={inSelection} onClick={() => selectDay(day)}>
      <span className="calendar-day-number">{day.getDate()}</span>
      {!isShared && <span className="calendar-day-dots" aria-hidden="true">
        {types.map(type => <span key={type} className="calendar-dot" data-tone={personalTypes[type].tone} />)}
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
      <div className="summary-title">
        <span className="icon-box tasks"><Icon name="calendar" /></span>
        <h1>캘린더</h1>
      </div>
      <div className="calendar-switch calendar-view-switch" role="group" aria-label="캘린더 전환">
        {[false, true].map(value => (
          <button key={String(value)} type="button" className="calendar-button" aria-pressed={isShared === value}
            onClick={() => { setIsShared(value); setActiveId(null) }}>
            {value ? '공유 캘린더' : '개인 캘린더'}
          </button>
        ))}
      </div>

      {isShared ? <section className="card calendar-card">
        <div className="calendar-shared-toolbar">
          <select className="calendar-button" aria-label="공유 캘린더 선택" value={calendarIndex}
            onChange={event => { setCalendarIndex(Number(event.target.value)); setActiveId(null) }}>
            {sharedCalendars.map((calendar, index) => <option key={calendar.name} value={index}>{calendar.name}</option>)}
          </select>
          {monthControls}
          <AddButton>일정 추가</AddButton>
        </div>
        <div className="calendar-shared-info">
          <Legend types={sharedTypes} />
          <span><Icon name="users" /> 공유 멤버 {currentCalendar.members}명</span>
        </div>
        <div className="calendar-scroll">
          <div className="calendar-shared-grid">
            {weekdayRow}
            {weeks.map(days => <SharedWeek key={+days[0]} days={days} entries={currentCalendar.entries}
              renderDay={renderDay} onEvent={selectSharedDay} onMore={selectSharedDay} />)}
          </div>
        </div>
        {sharedDay !== null && <section className="calendar-shared-records" aria-label="선택한 날짜의 일정">
          <h2>{dateLabel(sharedDay)}</h2>
          <RecordList entries={currentCalendar.entries.filter(entry => overlaps(entry, sharedDay))}
            types={sharedTypes} activeId={activeId} onSelect={entry => setActiveId(entry.id)} />
        </section>}
      </section> : <div className="calendar-personal">
        <section className="card calendar-card" aria-label="개인 월별 달력">
          {monthControls}
          <div className="calendar-switch calendar-mode" role="group" aria-label="날짜 선택 방식">
            <button type="button" className="calendar-button" aria-pressed={!rangeMode}
              onClick={() => setSelectionMode(false)}>하루 선택</button>
            <button type="button" className="calendar-button" aria-pressed={rangeMode}
              onClick={() => setSelectionMode(true)}>기간 선택</button>
          </div>
          {weekdayRow}
          {weeks.map(days => <div key={+days[0]} className="calendar-week">
            {days.map(day => <div key={+day}>{renderDay(day)}</div>)}
          </div>)}
          <Legend types={personalTypes} />
        </section>
        <section className="card calendar-card calendar-personal-records" aria-labelledby="calendar-records-title">
          <div>
            <h2 id="calendar-records-title">선택한 기록</h2>
            <p aria-live="polite">{dateLabel(start, end)}</p>
            {rangeMode && rangeEnd === null && <p>{choosingEnd ? '종료일' : '시작일'}을 선택해 주세요.</p>}
          </div>
          <RecordList entries={personalEntries.filter(entry => overlaps(entry, start, end))}
            types={personalTypes} activeId={activeId} onSelect={entry => setActiveId(entry.id)} />
          <AddButton>개인 일정 추가</AddButton>
        </section>
      </div>}

      <div className="calendar-footer" role="group" aria-label="일정 관리">
        <button type="button" className="calendar-button calendar-delete" disabled>삭제</button>
        <button type="button" className="calendar-button" disabled>취소</button>
        <button type="button" className="calendar-button" disabled>임시저장</button>
        <button type="button" className="calendar-button calendar-primary" disabled>저장</button>
      </div>
    </main>
  </>
}
