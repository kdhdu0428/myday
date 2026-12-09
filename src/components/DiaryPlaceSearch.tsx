import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import type { DiaryPlace } from '../data/diaryEntries'
import { loadKakaoMaps, searchKakaoPlaces, type KakaoPlace, type KakaoSearchPage } from '../data/kakaoMaps'
import { HomeMapPanel } from './HomeMapPanel'

type SearchResult = { status: 'loading' | 'error' } | { status: 'ready'; data: KakaoSearchPage }

function PlaceMapPreview({ place }: { place: KakaoPlace }) {
  const mapElement = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const { latitude, longitude } = place

  useEffect(() => {
    const container = mapElement.current
    if (!container) return
    let active = true
    let observer: ResizeObserver | undefined

    void loadKakaoMaps(import.meta.env.VITE_KAKAO_MAP_JS_KEY ?? '').then(sdk => {
      if (!active) return
      const center = new sdk.LatLng(latitude, longitude)
      observer = new ResizeObserver(() => {
        if (!container.clientWidth || !container.clientHeight) return
        container.replaceChildren()
        try {
          new sdk.StaticMap(container, { center, level: 3, marker: true })
          setFailed(false)
        } catch {
          setFailed(true)
        }
      })
      observer.observe(container)
    }).catch(() => {
      if (active) setFailed(true)
    })

    return () => {
      active = false
      observer?.disconnect()
      container.replaceChildren()
    }
  }, [latitude, longitude])

  return <div className="home-map-frame diary-place-map-preview">
    <div ref={mapElement} className="home-map-canvas" role="img" aria-label={`${place.name} 위치 지도`} />
    {failed && <p className="home-map-placeholder" role="status">지도 이미지를 불러오지 못했습니다.</p>}
  </div>
}

export function DiaryPlaceSearch({ place, disabled, onChange }: {
  place: DiaryPlace | null
  disabled: boolean
  onChange: (place: DiaryPlace) => void
}) {
  const [input, setInput] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchResult>()
  const [isOpen, setIsOpen] = useState(false)
  const [showMap, setShowMap] = useState(false)
  const [selectedPlace, setSelectedPlace] = useState<KakaoPlace | null>(null)
  const [page, setPage] = useState(1)
  const activeRequest = useRef<AbortController>(null)
  const keyword = useRef('')

  async function search(page: number) {
    activeRequest.current?.abort()
    const request = new AbortController()
    activeRequest.current = request
    setResult({ status: 'loading' })
    try {
      const sdk = await loadKakaoMaps(import.meta.env.VITE_KAKAO_MAP_JS_KEY ?? '')
      if (request.signal.aborted) return
      const data = await searchKakaoPlaces(new sdk.services.Places(), sdk.services.Status, keyword.current, page)
      if (!request.signal.aborted) setResult({ status: 'ready', data })
    } catch {
      if (!request.signal.aborted) setResult({ status: 'error' })
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>, searchInput: string) {
    event.preventDefault()
    if (disabled) return
    keyword.current = searchInput.trim()
    const emptyQuery = !keyword.current
    setShowMap(emptyQuery)
    setSelectedPlace(null)
    setPage(1)
    setIsOpen(true)
    if (!emptyQuery) void search(1)
  }

  const appliedName = place?.displayName ?? ''
  const inputValue = input ?? appliedName
  const resultPlaces = result?.status === 'ready' ? result.data.places : []
  const previewPlace = selectedPlace ?? resultPlaces[0]
  const canConfirm = !disabled && !!selectedPlace?.id && !!selectedPlace.name

  function closePopup() {
    setIsOpen(false)
    activeRequest.current?.abort()
    setQuery('')
    setResult(undefined)
    setSelectedPlace(null)
  }

  function confirmPlace() {
    if (!selectedPlace || !canConfirm) return
    const { id, name, address, latitude, longitude } = selectedPlace
    onChange({ id, displayName: name, address, latitude, longitude })
    setInput(null)
    closePopup()
  }

  return (
    <section className="diary-places" aria-labelledby="diary-places-title">
      <label id="diary-places-title" htmlFor="diary-place-query">방문 장소 <small>(선택)</small></label>
      <form className="diary-place-controls" onSubmit={event => {
        setQuery(inputValue)
        submit(event, inputValue)
      }}>
        <input id="diary-place-query" type="search" placeholder="장소명, 지역명, 주소"
          value={inputValue} title={input === null ? appliedName || undefined : undefined} disabled={disabled}
          onFocus={event => { if (input === null && appliedName) event.currentTarget.select() }}
          onChange={event => setInput(event.target.value)} />
        <button type="submit" className="more-button" aria-haspopup="dialog" disabled={disabled}>검색</button>
      </form>
      {isOpen && <dialog ref={showModal} className="diary-map-dialog"
        aria-labelledby={showMap ? 'home-map-title' : 'diary-place-results-title'}
        onCancel={event => {
          event.preventDefault()
          closePopup()
        }}>
        {showMap ? <HomeMapPanel onClose={closePopup} /> : <>
          <div className="diary-map-header">
            <h2 id="diary-place-results-title">장소 검색 결과</h2>
          </div>
          <form className="diary-place-controls" onSubmit={event => submit(event, query)}>
            <input type="text" aria-label="장소 검색어" placeholder="장소명, 지역명, 주소"
              value={query} onChange={event => setQuery(event.target.value)} />
            <button type="submit" className="more-button" disabled={disabled || !query.trim()}>검색</button>
          </form>
          {previewPlace && <PlaceMapPreview place={previewPlace} />}
          <small>장소 검색 제공 카카오맵</small>
        </>}
        {result?.status === 'loading' && <p role="status">장소를 검색하고 있습니다.</p>}
        {result?.status === 'error' && <p role="alert">장소 검색에 실패했습니다. 다시 검색해 주세요.</p>}
        {result?.status === 'ready' && (result.data.places.length === 0
          ? <p role="status">검색 결과가 없습니다.</p>
          : <>
            <ul className="diary-place-list home-map-result-list">
              {result.data.places.map(place => {
                const selected = selectedPlace?.id === place.id
                return <li key={place.id}>
                  <button type="button" disabled={disabled} aria-pressed={selected}
                    onClick={() => setSelectedPlace(place)}>
                    <strong>{place.name}{selected && ' (선택됨)'}</strong>
                    <span>{place.address || '주소 정보 없음'}</span>
                    <span>{place.category || '카테고리 정보 없음'}</span>
                  </button>
                </li>
              })}
            </ul>
            {(result.data.hasPrevPage || result.data.hasNextPage) && <div className="diary-place-controls">
              <button type="button" className="more-button" disabled={!result.data.hasPrevPage} onClick={() => {
                setPage(page - 1)
                void search(page - 1)
              }}>이전</button>
              <button type="button" className="more-button" disabled={!result.data.hasNextPage} onClick={() => {
                setPage(page + 1)
                void search(page + 1)
              }}>다음</button>
            </div>}
          </>)}
        {!showMap && <div className="diary-place-controls diary-place-confirm">
          {selectedPlace && <>
            <label htmlFor="diary-place-display-name">일기에 표시할 이름</label>
            <input id="diary-place-display-name" value={selectedPlace.name} readOnly />
          </>}
          <div className="diary-place-controls">
            <button type="button" className="more-button" disabled={!canConfirm} onClick={confirmPlace}>확인</button>
            <button type="button" className="more-button diary-place-close" onClick={closePopup}>닫기</button>
          </div>
        </div>}
      </dialog>}
    </section>
  )
}

function showModal(dialog: HTMLDialogElement | null) {
  if (!dialog) return
  dialog.showModal()
  return () => dialog.close()
}
