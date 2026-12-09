import { useContext, useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Header } from '../components/Header'
import { DiaryPlaceSearch } from '../components/DiaryPlaceSearch'
import { Icon, type IconName } from '../components/Icon'
import { AuthUserContext } from '../data/authUser'
import { diaryDateKey, moods } from '../data/diaries'
import { diaryWeatherOptions, fetchDiaryEntries, fetchDiaryEntry, persistDiaryEntry, removeDiaryEntry, type DiaryEntry, type DiaryPlace, type DiaryStatus, type DiaryWeather } from '../data/diaryEntries'
import { loadKakaoMaps, searchKakaoPlaces } from '../data/kakaoMaps'
import { useCurrentWeather } from '../data/useCurrentWeather'
import { getWeatherCondition } from '../data/weatherCodes'
import './BrowsePages.css'
import './DiaryPage.css'

const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

const diaryWeatherByIcon: Partial<Record<IconName, DiaryWeather>> = {
  sun: '맑음',
  cloud: '흐림',
  droplet: '비',
  snow: '눈',
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false

  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function DiaryPage() {
  const userId = useContext(AuthUserContext)?.id
  const [today] = useState(() => diaryDateKey(new Date()))
  const [lookupDate, setLookupDate] = useState(today)
  const [showDateError, setShowDateError] = useState(false)
  const [entryDate, setEntryDate] = useState(today)
  const [showEntryDateError, setShowEntryDateError] = useState(false)
  const [emotion, setEmotion] = useState('')
  const [gratitude, setGratitude] = useState('')
  const [selectedWeather, setSelectedWeather] = useState<DiaryWeather | '' | null>(null)
  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null)
  const editingId = editingEntry?.id ?? null
  const [query, setQuery] = useState<{ date: string | null }>({ date: null })
  const [savedDiaries, setSavedDiaries] = useState<DiaryEntry[] | null | undefined>()
  const [officialPlaceNames, setOfficialPlaceNames] = useState<Record<string, string>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewedEntry, setViewedEntry] = useState<DiaryEntry | null | undefined>()
  const viewing = selectedId !== null
  const [pending, setPending] = useState<DiaryStatus | 'delete' | null>(null)
  const mutationLocked = useRef(false)
  const newDiaryId = useRef<string>(null)
  const [place, setPlace] = useState<DiaryPlace | null>(null)
  const [storageError, setStorageError] = useState('')
  const datePicker = useRef<HTMLInputElement>(null)
  const entryDateInput = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const validDate = isValidDate(lookupDate)
  const validEntryDate = isValidDate(entryDate)
  const showCurrentWeather = !viewing && editingId === null && entryDate === today
  const { state: currentWeatherState, latestWeather, retry } = useCurrentWeather(showCurrentWeather)
  const currentWeather = currentWeatherState.status === 'ready' ? currentWeatherState.weather : undefined
  const currentCondition = currentWeather && getWeatherCondition(currentWeather.code)
  const automaticIcon = showCurrentWeather && latestWeather ? getWeatherCondition(latestWeather.code).icon : undefined
  const weather = selectedWeather ?? (automaticIcon && diaryWeatherByIcon[automaticIcon]) ?? ''
  const hasDiaryText = Boolean(emotion.trim() && gratitude.trim())
  const headingDate = viewedEntry?.date ?? (editingEntry ? (validEntryDate ? entryDate : editingEntry.date) : today)

  useEffect(() => {
    if (editingEntry || viewedEntry) heading.current?.focus()
  }, [editingEntry, viewedEntry])

  useEffect(() => {
    if (!userId) return
    const request = new AbortController()
    fetchDiaryEntries(userId, query.date, request.signal, { includePlaces: true }).then(
      (entries) => {
        if (request.signal.aborted) return
        setSavedDiaries(entries)
        if (query.date && entries.length === 1) selectEntry(entries[0].id)
      },
      () => { if (!request.signal.aborted) setSavedDiaries(null) },
    )
    return () => request.abort()
  }, [query, userId])

  useEffect(() => {
    const labels = new Map<string, string>()
    for (const entry of savedDiaries ?? []) {
      for (const place of entry.diary_places ?? []) {
        if (place.display_name) labels.set(place.kakao_place_id, place.display_name)
      }
    }
    if (labels.size === 0) return

    const request = new AbortController()
    async function lookupNames() {
      const sdk = await loadKakaoMaps(import.meta.env.VITE_KAKAO_MAP_JS_KEY ?? '')
      const service = new sdk.services.Places()
      for (const [id, label] of labels) {
        if (request.signal.aborted) return
        try {
          const { places } = await searchKakaoPlaces(service, sdk.services.Status, label, 1)
          const match = places.find(place => place.id === id)
          if (match && !request.signal.aborted) {
            setOfficialPlaceNames(names => ({ ...names, [id]: match.name }))
          }
        } catch {
          // A failed lookup leaves the user-entered name visible.
        }
      }
    }

    void lookupNames().catch(() => { /* The saved names remain available when the SDK fails. */ })
    return () => request.abort()
  }, [savedDiaries])

  useEffect(() => {
    if (!selectedId || !userId) return
    const request = new AbortController()
    fetchDiaryEntry(userId, selectedId, request.signal).then(
      (entry) => { if (!request.signal.aborted) setViewedEntry(entry) },
      () => { if (!request.signal.aborted) setViewedEntry(null) },
    )
    return () => request.abort()
  }, [selectedId, userId])

  function selectEntry(id: string | null) {
    setViewedEntry(undefined)
    setSelectedId(id)
  }

  function loadDate(date: string | null) {
    if (date) setLookupDate(date)
    selectEntry(null)
    setSavedDiaries(undefined)
    setQuery({ date })
  }

  function validateLookup(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutationLocked.current) return
    setShowDateError(!validDate)
    if (validDate) loadDate(lookupDate)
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

  async function saveDiary(status: DiaryStatus) {
    if (viewing || mutationLocked.current || (status === 'completed' && !hasDiaryText)) return
    if (!validEntryDate) {
      setShowEntryDateError(true)
      entryDateInput.current?.focus()
      return
    }
    if (rejectFutureDate(entryDate)) {
      entryDateInput.current?.focus()
      return
    }

    mutationLocked.current = true
    setPending(status)
    setStorageError('')
    try {
      const diaryId = editingId ?? (newDiaryId.current ??= crypto.randomUUID())
      await persistDiaryEntry(userId, {
        date: entryDate,
        weather: weather || null,
        emotion_diary: emotion.trim(),
        gratitude_diary: gratitude.trim(),
      }, diaryId, editingId === null, status, place ? [place] : [])
      clearEditor()
      setShowDateError(false)
      loadDate(query.date === null ? null : entryDate)
      window.alert(status === 'draft' ? '일기를 임시저장했습니다.' : editingId === null ? '일기를 저장했습니다.' : '수정한 일기를 저장했습니다.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setStorageError('일기를 저장할 수 없습니다. 입력한 내용은 그대로 유지됩니다.')
    } finally {
      mutationLocked.current = false
      setPending(null)
    }
  }

  function editDiary(entry: DiaryEntry) {
    selectEntry(null)
    newDiaryId.current = null
    setPlace(null)
    setEditingEntry(entry)
    setEntryDate(entry.date)
    setEmotion(entry.emotion_diary ?? '')
    setGratitude(entry.gratitude_diary ?? '')
    setSelectedWeather(entry.weather ?? '')
    setShowEntryDateError(false)
    setStorageError('')
  }

  function clearEditor() {
    newDiaryId.current = null
    setPlace(null)
    setEditingEntry(null)
    setEntryDate(diaryDateKey(new Date()))
    setEmotion('')
    setGratitude('')
    setSelectedWeather(null)
    setShowEntryDateError(false)
    setStorageError('')
  }

  async function deleteDiary(id: string) {
    if (mutationLocked.current || !window.confirm('이 일기를 삭제할까요?')) return

    mutationLocked.current = true
    setPending('delete')
    setStorageError('')
    try {
      await removeDiaryEntry(userId, id)
      if (id === selectedId) selectEntry(null)
      if (id === editingId) clearEditor()
      setQuery((current) => ({ date: current.date }))
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setStorageError('일기를 삭제할 수 없습니다. 다시 시도해 주세요.')
    } finally {
      mutationLocked.current = false
      setPending(null)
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
              <h1 ref={heading} tabIndex={-1}>{viewing ? '일기 보기' : editingEntry ? '일기 수정' : '일기 작성'}</h1>
              {(!viewing || viewedEntry) && <time dateTime={headingDate}>{dateFormatter.format(new Date(headingDate))}</time>}
            </div>
          </div>
          <div className="diary-weather">
            {showCurrentWeather && currentWeather && currentCondition && (
              <small className="diary-weather-source">
                날씨 데이터 <a href="https://open-meteo.com/" rel="noreferrer">Open-Meteo</a>
                {' · '}<a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">CC BY 4.0</a>
                {' · '}기온 반올림
              </small>
            )}
            <div className="diary-weather-row" role="group" aria-label="날씨">
              {showCurrentWeather && currentWeather && currentCondition && (
                <div className="diary-weather-reading" role="status">
                  <span className="weather-icon" data-icon={currentCondition.icon}><Icon name={currentCondition.icon} /></span>
                  <span className="weather-condition">{currentCondition.label}</span>
                  <strong>{Math.round(currentWeather.temperature)}°C</strong>
                </div>
              )}
              <select aria-label={viewing ? '기록한 날씨' : '일기에 기록할 날씨'}
                value={viewing ? viewedEntry?.weather ?? '' : weather} disabled={viewing || pending !== null}
                onChange={(event) => setSelectedWeather(event.target.value as DiaryWeather | '')}>
                <option value="">{viewing ? '기록된 날씨 없음' : '날씨 선택 안 함'}</option>
                {diaryWeatherOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            {showCurrentWeather && (
              <div className="diary-weather-details">
                {currentWeatherState.status === 'loading' && <p role="status">현재 날씨를 확인하고 있습니다.</p>}
                {currentWeatherState.status === 'error' && <p role="status">{currentWeatherState.message}</p>}
                {(currentWeatherState.status === 'consent' || currentWeatherState.status === 'error') && (
                  <button type="button" className="more-button" onClick={retry}>
                    {currentWeatherState.status === 'consent' ? '현재 위치로 날씨 보기' : '다시 시도'}
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="diary-entry-date">
            <label htmlFor="diary-entry-date">일기 날짜</label>
            <input
              id="diary-entry-date"
              ref={entryDateInput}
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              required
              disabled={viewing || pending !== null}
              value={viewing ? viewedEntry?.date ?? '' : entryDate}
              onChange={(event) => changeEntryDate(event.target.value)}
              aria-invalid={!viewing && showEntryDateError && !validEntryDate}
              aria-describedby={!viewing && showEntryDateError && !validEntryDate ? 'diary-entry-date-error' : undefined}
            />
            {!viewing && showEntryDateError && !validEntryDate && (
              <p id="diary-entry-date-error" role="alert">저장할 일기 날짜를 선택해 주세요.</p>
            )}
          </div>
          {!viewing && <DiaryPlaceSearch key={editingId ?? 'new'} place={place}
            onChange={setPlace} disabled={pending !== null} />}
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
              <button type="submit" className="more-button" disabled={pending !== null}>조회</button>
              {query.date !== null && (
                <button type="button" className="more-button" disabled={pending !== null} onClick={() => {
                  setShowDateError(false)
                  loadDate(null)
                }}>전체 보기</button>
              )}
            </div>
            {showDateError && !validDate && (
              <p id="diary-date-error" role="alert">실제 날짜를 YYYY-MM-DD 형식으로 입력해 주세요.</p>
            )}
          </form>
        </div>

        {viewing && viewedEntry === undefined && <p role="status">일기를 불러오는 중입니다.</p>}
        {viewing && viewedEntry === null && <p role="alert">일기를 불러올 수 없습니다. 닫은 뒤 목록에서 다시 선택해 주세요.</p>}
        <div className="diary-editors">
          <label className="card diary-editor diary-editor-emotion">
            <span>감정 일기</span>
            <textarea placeholder={viewing ? undefined : '오늘 어떤 감정을 느꼈나요?'}
              value={viewing ? viewedEntry?.emotion_diary ?? '' : emotion} readOnly={viewing} required disabled={pending !== null}
              onChange={(event) => setEmotion(event.target.value)} />
          </label>
          <label className="card diary-editor diary-editor-gratitude">
            <span>감사 일기</span>
            <textarea placeholder={viewing ? undefined : '오늘 감사했던 일을 적어 보세요.'}
              value={viewing ? viewedEntry?.gratitude_diary ?? '' : gratitude} readOnly={viewing} required
              disabled={pending !== null} onChange={(event) => setGratitude(event.target.value)} />
          </label>
        </div>

        <div className="card diary-mood">
          <fieldset aria-labelledby="diary-mood-title" disabled title="현재 일기 테이블에는 기분 저장 항목이 없습니다.">
            <div className="diary-mood-row">
              <span id="diary-mood-title">오늘의 평균 기분</span>
              <div className="diary-mood-options">
                {moods.map(({ label, emoji }) => (
                  <label key={label}>
                    <input type="radio" name="diary-mood" value={label} />
                    <span><span aria-hidden="true">{emoji}</span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </fieldset>
        </div>

        <div className="diary-actions">
          <button type="button" className="more-button diary-delete" disabled={viewing || editingId === null || pending !== null}
            onClick={() => { if (editingId) void deleteDiary(editingId) }}>삭제</button>
          <div className="diary-actions-right">
            <button type="button" className="more-button diary-cancel" disabled={(!viewing && editingId === null) || pending !== null}
              onClick={() => viewing ? selectEntry(null) : clearEditor()}>{viewing ? '닫기' : '취소'}</button>
            <button type="button" className="more-button diary-draft" disabled={viewing || pending !== null}
              onClick={() => void saveDiary('draft')}>{pending === 'draft' ? '임시저장 중…' : '임시저장'}</button>
            <button type="button" className="more-button diary-save" disabled={viewing || !hasDiaryText || pending !== null}
              onClick={() => void saveDiary('completed')}>
              {pending === 'completed' ? '저장 중…' : editingId === null ? '저장' : '수정 저장'}
            </button>
          </div>
        </div>

        <section className="card diary-archive" aria-labelledby="diary-archive-title">
          <h2 id="diary-archive-title">일기 목록</h2>
          <p role="alert">{storageError}</p>
          {savedDiaries === undefined ? (
            <p role="status">저장된 일기를 불러오는 중입니다.</p>
          ) : savedDiaries === null ? (
            <p>저장된 일기를 불러올 수 없습니다.</p>
          ) : savedDiaries.length === 0 ? (
            <p>{query.date === null ? '저장된 일기가 없습니다.' : '선택한 날짜에 저장된 일기가 없습니다.'}</p>
          ) : (
            <ul>
              {savedDiaries.map(entry => {
                const namedPlaces = entry.diary_places?.filter(place => officialPlaceNames[place.kakao_place_id]) ?? []
                return (
                  <li key={entry.id} className="diary-archive-entry">
                    <details>
                      <summary onClick={() => {
                        if (pending !== null) return
                        if (selectedId === entry.id) heading.current?.focus()
                        else selectEntry(entry.id)
                      }}>
                        <time dateTime={entry.date}>{dateFormatter.format(new Date(entry.date))}</time>
                        <span className="diary-archive-preview">{entry.emotion_diary || entry.gratitude_diary}</span>
                        {entry.status === 'draft' && <small>임시저장</small>}
                      </summary>
                      {entry.weather && <p>날씨 {entry.weather}</p>}
                      {entry.emotion_diary && <div><h3>감정 일기</h3><p>{entry.emotion_diary}</p></div>}
                      {entry.gratitude_diary && <div><h3>감사 일기</h3><p>{entry.gratitude_diary}</p></div>}
                    </details>
                    <div className="diary-archive-actions">
                      <button type="button" className="more-button" aria-label={`${entry.date} 일기 수정`}
                        disabled={pending !== null} onClick={() => editDiary(entry)}>일기 수정</button>
                      <button type="button" className="more-button diary-delete" aria-label={`${entry.date} 일기 삭제`}
                        disabled={pending !== null} onClick={() => deleteDiary(entry.id)}>삭제</button>
                    </div>
                    {namedPlaces.length > 0 && (
                      <div className="diary-archive-places">
                        <span>방문 장소</span>
                        {namedPlaces.map(({ kakao_place_id }) => (
                          <a key={kakao_place_id} href={`https://place.map.kakao.com/${encodeURIComponent(kakao_place_id)}`}
                            target="_blank" rel="noopener noreferrer">
                            {officialPlaceNames[kakao_place_id]}
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}
