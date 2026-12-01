import { useRef, useState, type SubmitEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { sampleDate, sampleWeather, weatherIcons } from '../data/home'
import './BrowsePages.css'
import './DiaryPage.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

const moods = [
  { label: '매우 좋음', emoji: '😄' },
  { label: '좋음', emoji: '🙂' },
  { label: '보통', emoji: '😐' },
  { label: '나쁨', emoji: '🙁' },
  { label: '매우 나쁨', emoji: '😢' },
]

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false

  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function DiaryPage() {
  const [lookupDate, setLookupDate] = useState(sampleDate)
  const [showDateError, setShowDateError] = useState(false)
  const datePicker = useRef<HTMLInputElement>(null)
  const validDate = isValidDate(lookupDate)
  const weatherIcon = weatherIcons[sampleWeather.condition]

  function validateLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowDateError(!validDate)
  }

  return (
    <>
      <Header activeMenu="diary" />
      <main className="shell dashboard browse-page diary-page">
        <div className="diary-page-header">
          <div className="summary-title">
            <span className="icon-box diary"><Icon name="diary" /></span>
            <div>
              <h1>일기 작성</h1>
              <time dateTime={sampleDate}>{dateFormatter.format(new Date(sampleDate))}</time>
            </div>
          </div>
          <div className="diary-weather" aria-label="오늘의 날씨">
            <span className="weather-icon" data-icon={weatherIcon}><Icon name={weatherIcon} /></span>
            <span className="weather-condition">{sampleWeather.condition}</span>
            <strong>{sampleWeather.temperature}°C</strong>
          </div>
          <form className="diary-lookup" onSubmit={validateLookup} noValidate>
            <label htmlFor="diary-lookup-date">일기 조회</label>
            <div className="diary-lookup-controls">
              <div className="diary-lookup-date-field">
                <input
                  id="diary-lookup-date"
                  type="text"
                  placeholder="YYYY-MM-DD"
                  value={lookupDate}
                  onChange={(event) => setLookupDate(event.target.value)}
                  aria-invalid={showDateError && !validDate}
                  aria-describedby={showDateError && !validDate ? 'diary-date-error' : undefined}
                />
                <input
                  ref={datePicker}
                  className="diary-native-picker"
                  type="date"
                  aria-hidden="true"
                  tabIndex={-1}
                  min="0001-01-01"
                  max="9999-12-31"
                  value={validDate ? lookupDate : ''}
                  onChange={(event) => setLookupDate(event.target.value)}
                />
                <button
                  type="button"
                  className="diary-calendar-button"
                  aria-label="달력으로 조회 날짜 선택"
                  onClick={() => datePicker.current?.showPicker?.()}
                >
                  <Icon name="calendar" />
                </button>
              </div>
              <button type="submit" className="more-button">조회</button>
            </div>
            {showDateError && !validDate && (
              <p id="diary-date-error" role="alert">실제 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.</p>
            )}
          </form>
        </div>

        <div className="diary-editors">
          <label className="card diary-editor diary-editor-emotion">
            <span>감정 일기</span>
            <textarea placeholder="오늘 어떤 감정을 느꼈나요?" />
          </label>
          <label className="card diary-editor diary-editor-gratitude">
            <span>감사 일기</span>
            <textarea placeholder="오늘 감사했던 일을 적어 보세요." />
          </label>
        </div>

        <fieldset className="card diary-mood">
          <legend>오늘의 평균 기분</legend>
          <div className="diary-mood-options">
            {moods.map(({ label, emoji }) => (
              <label key={label}>
                <input type="radio" name="diary-mood" value={label} />
                <span><span aria-hidden="true">{emoji}</span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="diary-actions">
          <button type="button" className="more-button diary-delete" disabled>삭제</button>
          <div className="diary-actions-right">
            <button type="button" className="more-button diary-cancel" disabled>취소</button>
            <button type="button" className="more-button diary-draft" disabled>임시저장</button>
            <button type="button" className="more-button diary-save" disabled>저장</button>
          </div>
        </div>
      </main>
    </>
  )
}
