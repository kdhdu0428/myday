import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Header } from '../components/Header'
import { Icon } from '../components/Icon'
import { diaryDateKey, moods, readSavedDiaries, useSavedDiaries, writeSavedDiaries, type Mood, type SavedDiary } from '../data/diaries'
import { sampleWeather, weatherIcons } from '../data/home'
import './BrowsePages.css'
import './DiaryPage.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false

  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function DiaryPage() {
  const [today] = useState(() => diaryDateKey(new Date()))
  const [lookupDate, setLookupDate] = useState(today)
  const [showDateError, setShowDateError] = useState(false)
  const [entryDate, setEntryDate] = useState(today)
  const [showEntryDateError, setShowEntryDateError] = useState(false)
  const [emotion, setEmotion] = useState('')
  const [gratitude, setGratitude] = useState('')
  const [mood, setMood] = useState<Mood | ''>('')
  const [editingEntry, setEditingEntry] = useState<SavedDiary | null>(null)
  const editingId = editingEntry?.id ?? null
  const savedDiaries = useSavedDiaries()
  const [storageError, setStorageError] = useState('')
  const datePicker = useRef<HTMLInputElement>(null)
  const entryDateInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const validDate = isValidDate(lookupDate)
  const validEntryDate = isValidDate(entryDate)
  const weatherIcon = weatherIcons[sampleWeather.condition]
  const hasDiaryText = Boolean(emotion.trim() || gratitude.trim() || editingEntry?.title)
  const headingDate = editingEntry ? (validEntryDate ? entryDate : editingEntry.date) : today

  useEffect(() => {
    if (editingEntry) heading.current?.focus()
  }, [editingEntry])

  function validateLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setShowDateError(!validDate)
  }

  function rejectFutureDate(date: string) {
    if (date <= diaryDateKey(new Date())) return false

    window.alert('오늘날짜 이후로는 작성할 수 없습니다.')
    return true
  }

  function changeEntryDate(date: string) {
    if (isValidDate(date) && rejectFutureDate(date)) return
    setEntryDate(date)
  }

  function saveDiary() {
    if (!hasDiaryText) return
    if (!validEntryDate) {
      setShowEntryDateError(true)
      entryDateInput.current?.focus()
      return
    }
    if (rejectFutureDate(entryDate)) {
      entryDateInput.current?.focus()
      return
    }

    try {
      const saved = readSavedDiaries()
      const existing = saved.find(entry => entry.id === editingId)
      if (editingId !== null && !existing) {
        setStorageError('수정할 일기를 찾을 수 없습니다. 입력한 내용은 그대로 유지됩니다.')
        return
      }
      const entry: SavedDiary = {
        ...existing,
        id: editingId ?? crypto.randomUUID(),
        date: entryDate,
        emotion: emotion.trim(),
        gratitude: gratitude.trim(),
        mood,
      }
      const entries = editingId === null ? [entry, ...saved] : saved.map(item => item.id === editingId ? entry : item)
      writeSavedDiaries(entries)
      clearEditor()
    } catch {
      setStorageError('일기를 저장할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.')
      return
    }

    window.alert(editingId === null ? '나만 보기로 저장 완료' : '수정한 일기를 저장했습니다.')
  }

  function editDiary(entry: SavedDiary) {
    setEditingEntry(entry)
    setEntryDate(entry.date)
    setEmotion(entry.emotion)
    setGratitude(entry.gratitude)
    setMood(entry.mood)
    setShowEntryDateError(false)
    setStorageError('')
  }

  function clearEditor() {
    setEditingEntry(null)
    setEntryDate(diaryDateKey(new Date()))
    setEmotion('')
    setGratitude('')
    setMood('')
    setShowEntryDateError(false)
    setStorageError('')
  }

  function deleteDiary(id: string) {
    if (!window.confirm('이 일기를 삭제할까요?')) return

    try {
      const entries = readSavedDiaries().filter((entry) => entry.id !== id)
      writeSavedDiaries(entries)
      setStorageError('')
    } catch {
      setStorageError('일기를 삭제할 수 없습니다. 브라우저 저장 공간을 확인해 주세요.')
    }
  }

  return (
    <>
      <Header activeMenu="diary" />
      <main className="shell dashboard browse-page diary-page">
        <div className="diary-page-header">
          <div className="summary-title">
            <span className="icon-box diary"><Icon name="diary" /></span>
            <div>
              <h1 ref={heading} tabIndex={-1}>{editingEntry ? '일기 수정' : '일기 작성'}</h1>
              {editingEntry?.title && <p className="diary-edit-title">{editingEntry.title}</p>}
              <time dateTime={headingDate}>{dateFormatter.format(new Date(headingDate))}</time>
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
          <div className="diary-entry-date">
            <label htmlFor="diary-entry-date">일기 날짜</label>
            <input
              id="diary-entry-date"
              ref={entryDateInput}
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              required
              value={entryDate}
              onChange={(event) => changeEntryDate(event.target.value)}
              aria-invalid={showEntryDateError && !validEntryDate}
              aria-describedby={showEntryDateError && !validEntryDate ? 'diary-entry-date-error' : undefined}
            />
            {showEntryDateError && !validEntryDate && (
              <p id="diary-entry-date-error" role="alert">저장할 일기 날짜를 선택해 주세요.</p>
            )}
          </div>
          <label className="card diary-editor diary-editor-emotion">
            <span>감정 일기</span>
            <textarea placeholder="오늘 어떤 감정을 느꼈나요?" value={emotion}
              onChange={(event) => setEmotion(event.target.value)} />
          </label>
          <label className="card diary-editor diary-editor-gratitude">
            <span>감사 일기</span>
            <textarea placeholder="오늘 감사했던 일을 적어 보세요." value={gratitude} onChange={(event) => setGratitude(event.target.value)} />
          </label>
        </div>

        <div className="card diary-mood">
          <fieldset aria-labelledby="diary-mood-title">
            <div className="diary-mood-row">
              <span id="diary-mood-title">오늘의 평균 기분</span>
              <div className="diary-mood-options">
                {moods.map(({ label, emoji }) => (
                  <label key={label}>
                    <input type="radio" name="diary-mood" value={label} checked={mood === label} onChange={() => setMood(label)} />
                    <span><span aria-hidden="true">{emoji}</span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
        </div>

        <div className="diary-actions">
          <button type="button" className="more-button diary-delete" disabled>삭제</button>
          <div className="diary-actions-right">
            <button type="button" className="more-button diary-cancel" disabled={editingId === null} onClick={clearEditor}>취소</button>
            <button type="button" className="more-button diary-draft" disabled>임시저장</button>
            <button type="button" className="more-button diary-save" disabled={!hasDiaryText} onClick={saveDiary}>
              {editingId === null ? '저장' : '수정 저장'}
            </button>
          </div>
        </div>

        <section className="card diary-archive" aria-labelledby="diary-archive-title">
          <h2 id="diary-archive-title">일기 목록</h2>
          <p role="status">{storageError}</p>
          {savedDiaries === undefined ? (
            <p role="status">저장된 일기를 불러오는 중입니다.</p>
          ) : savedDiaries === null ? (
            <p>저장된 일기를 불러올 수 없습니다.</p>
          ) : savedDiaries.length === 0 ? (
            <p>아직 저장한 일기가 없습니다.</p>
          ) : (
            <ul>
              {savedDiaries.map((entry) => (
                <li key={entry.id} className="diary-archive-entry">
                  <details>
                    <summary>
                      <time dateTime={entry.date}>{dateFormatter.format(new Date(entry.date))}</time>
                      {entry.mood && (
                        <span className="diary-archive-mood">
                          <span aria-hidden="true">{moods.find(({ label }) => label === entry.mood)?.emoji}</span>
                          {' '}{entry.mood}
                        </span>
                      )}
                      <span className="diary-archive-preview">{entry.title || entry.emotion || entry.gratitude}</span>
                    </summary>
                    {entry.title && <div><h3>{entry.title}</h3></div>}
                    {entry.emotion && <div><h3>감정 일기</h3><p>{entry.emotion}</p></div>}
                    {entry.gratitude && <div><h3>감사 일기</h3><p>{entry.gratitude}</p></div>}
                  </details>
                  <div className="diary-archive-actions">
                    <button type="button" className="more-button" aria-label={`${entry.date} 일기 수정`}
                      onClick={() => editDiary(entry)}>일기 수정</button>
                    <button type="button" className="more-button diary-delete" aria-label={`${entry.date} 일기 삭제`}
                      onClick={() => deleteDiary(entry.id)}>삭제</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}
