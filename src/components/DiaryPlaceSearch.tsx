import { useRef, useState, type SubmitEvent } from 'react'
import { loadKakaoMaps, searchKakaoPlaces, type KakaoPlace, type KakaoSearchPage } from '../data/kakaoMaps'
import { HomeMapPanel } from './HomeMapPanel'

type SearchResult = { status: 'loading' | 'error' } | { status: 'ready'; data: KakaoSearchPage }

export function DiaryPlaceSearch({ places, disabled, onChange }: {
  places: KakaoPlace[]
  disabled: boolean
  onChange: (places: KakaoPlace[]) => void
}) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchResult>()
  const [showMap, setShowMap] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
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

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled) return
    keyword.current = query.trim()
    const emptyQuery = !keyword.current
    setShowMap(emptyQuery)
    dialog.current?.showModal()
    if (!emptyQuery) void search(1)
  }

  const [page, setPage] = useState(1)

  return (
    <section className="diary-places" aria-labelledby="diary-places-title">
      <label id="diary-places-title" htmlFor="diary-place-query">방문 장소 <small>(선택)</small></label>
      <form className="diary-place-controls" onSubmit={submit}>
        <input id="diary-place-query" type="search" placeholder="장소명, 지역명, 주소"
          value={query} onChange={event => setQuery(event.target.value)} disabled={disabled} />
        <button type="submit" className="more-button" aria-haspopup="dialog" disabled={disabled}>검색</button>
      </form>
      {places.length > 0 && <ul className="diary-place-list">
        {places.map(place => (
          <li key={place.id}>
            <span>{place.name}</span>
            <button type="button" className="more-button" disabled={disabled} aria-label={place.name + ' 제거'}
              onClick={() => onChange(places.filter(selected => selected.id !== place.id))}>제거</button>
          </li>
        ))}
      </ul>}
      <dialog ref={dialog} className="diary-map-dialog" aria-labelledby="diary-place-results-title" onClose={() => {
        activeRequest.current?.abort()
        setResult(undefined)
        setShowMap(false)
        setPage(1)
      }}>
        <div className="diary-map-header">
          <h2 id="diary-place-results-title">{showMap ? '지도' : '장소 검색 결과'}</h2>
          <button type="button" className="more-button" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        {showMap ? <HomeMapPanel /> : <small>장소 검색 제공 카카오맵</small>}
        {result?.status === 'loading' && <p role="status">장소를 검색하고 있습니다.</p>}
        {result?.status === 'error' && <p role="alert">장소 검색에 실패했습니다. 창을 닫고 다시 검색해 주세요.</p>}
        {result?.status === 'ready' && (result.data.places.length === 0
          ? <p role="status">검색 결과가 없습니다.</p>
          : <>
            <ul className="diary-place-list home-map-result-list">
              {result.data.places.map(place => {
                const selected = places.some(item => item.id === place.id)
                return <li key={place.id}>
                  <button type="button" disabled={disabled || selected} onClick={() => {
                    onChange([...places, place])
                    dialog.current?.close()
                  }}>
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
      </dialog>
    </section>
  )
}
