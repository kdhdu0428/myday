import { useEffect, useRef, useState, type FormEvent } from 'react'
import { KakaoSdkError, loadKakaoMaps, searchKakaoPlaces } from '../data/kakaoMaps'
import type { KakaoMap, KakaoMaps, KakaoMarker, KakaoPlace, KakaoSearchPage } from '../data/kakaoMaps'
import './HomeGroupsAndMap.css'

const mapKey = (import.meta.env.VITE_KAKAO_MAP_JS_KEY as string | undefined)?.trim()
const kakaoMapStatus = {
  loading: '지도를 불러오는 중입니다.',
  'missing-key': '장소 검색을 사용하려면 카카오맵 JavaScript 키를 설정해 주세요.',
  authentication: '카카오맵 인증에 실패했습니다. JavaScript 키가 올바르고 활성 상태인지 확인해 주세요.',
  domain: '카카오맵에 등록되지 않은 사이트입니다. 현재 접속 주소를 JavaScript SDK 도메인에 등록해 주세요.',
  services: '카카오맵 장소 검색 라이브러리를 불러오지 못했습니다. 다시 시도해 주세요.',
  load: '카카오맵을 불러오지 못했습니다. 네트워크 연결, JavaScript 키, SDK 도메인 및 카카오맵 사용 설정을 확인해 주세요.',
  ready: '',
}

type MapSession = {
  sdk: KakaoMaps
  map: KakaoMap
  places: InstanceType<KakaoMaps['services']['Places']>
  popup: InstanceType<KakaoMaps['InfoWindow']>
  markers: Map<string, { marker: KakaoMarker; onClick: () => void }>
}
type SearchPage = KakaoSearchPage & { keyword: string; page: number }

function clearMarkers(session: MapSession) {
  session.popup.close()
  for (const { marker, onClick } of session.markers.values()) {
    session.sdk.event.removeListener(marker, 'click', onClick)
    marker.setMap(null)
  }
  session.markers.clear()
}

export function HomeMapPanel({ onClose }: { onClose?: () => void }) {
  const mapElement = useRef<HTMLDivElement>(null)
  const resultList = useRef<HTMLUListElement>(null)
  const sessionRef = useRef<MapSession>(null)
  const initializeMapRef = useRef<() => Promise<MapSession | null>>(null)
  const requestRef = useRef<{ keyword: string; page: number }>(null)
  const [mapStatus, setMapStatus] = useState<keyof typeof kakaoMapStatus>(mapKey ? 'loading' : 'missing-key')
  const [input, setInput] = useState('')
  const [result, setResult] = useState<SearchPage | null>(null)
  const [searchStatus, setSearchStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    const container = mapElement.current
    if (!container || !mapKey) return
    let active = true
    let dispose: (() => void) | undefined
    let initialization: Promise<MapSession | null> | undefined

    const initializeMap = () => {
      if (initialization) return initialization
      setMapStatus('loading')
      initialization = loadKakaoMaps(mapKey).then(createSession).catch((error: unknown) => {
        initialization = undefined
        if (active) setMapStatus(error instanceof KakaoSdkError ? error.reason : 'load')
        return null
      })
      return initialization
    }

    function createSession(sdk: KakaoMaps) {
      if (!active || !container) return null
      const map = new sdk.Map(container, {
        center: new sdk.LatLng(37.5665, 126.9780),
        level: 6,
        scrollwheel: false,
      })
      const session: MapSession = {
        sdk,
        map,
        places: new sdk.services.Places(),
        popup: new sdk.InfoWindow(),
        markers: new Map(),
      }
      const zoom = new sdk.ZoomControl()
      map.addControl(zoom, sdk.ControlPosition.RIGHT)
      const observer = new ResizeObserver(() => map.relayout())
      observer.observe(container)
      sessionRef.current = session
      setMapStatus('ready')

      dispose = () => {
        observer.disconnect()
        clearMarkers(session)
        map.removeControl(zoom)
      }
      return session
    }

    initializeMapRef.current = initializeMap
    void initializeMap()

    return () => {
      active = false
      initializeMapRef.current = null
      requestRef.current = null
      sessionRef.current = null
      dispose?.()
    }
  }, [])

  function selectPlace(session: MapSession, place: KakaoPlace) {
    const selected = session.markers.get(place.id)?.marker
    if (!selected) return
    for (const { marker } of session.markers.values()) {
      marker.setOpacity(marker === selected ? 1 : .55)
      marker.setZIndex(marker === selected ? 1 : 0)
    }

    const content = document.createElement('div')
    content.className = 'home-map-popup'
    const title = document.createElement('strong')
    title.textContent = place.name
    const address = document.createElement('span')
    address.textContent = place.address || '주소 정보 없음'
    content.append(title, address)
    session.map.setCenter(new session.sdk.LatLng(place.latitude, place.longitude))
    session.popup.setContent(content)
    session.popup.open(session.map, selected)
    setSelectedId(place.id)
  }

  function displayPlaces(session: MapSession, places: KakaoPlace[]) {
    const { sdk, map, markers } = session
    clearMarkers(session)
    const bounds = new sdk.LatLngBounds()
    for (const place of places) {
      const position = new sdk.LatLng(place.latitude, place.longitude)
      const marker = new sdk.Marker({ map, position, clickable: true })
      const onClick = () => selectPlace(session, place)
      sdk.event.addListener(marker, 'click', onClick)
      markers.set(place.id, { marker, onClick })
      bounds.extend(position)
    }

    const first = places[0]
    if (!first) return
    if (places.every(place => place.latitude === first.latitude && place.longitude === first.longitude)) {
      map.setLevel(4)
      map.setCenter(new sdk.LatLng(first.latitude, first.longitude))
    } else {
      map.setBounds(bounds, 48, 40, 32, 32)
    }
  }

  async function search(keyword: string, page: number) {
    const pending = requestRef.current
    if (!keyword || (pending?.keyword === keyword && pending.page === page)) return
    const initializeMap = initializeMapRef.current
    if (!initializeMap) {
      setSearchStatus('error')
      return
    }

    const request = { keyword, page }
    requestRef.current = request
    setSearchStatus('loading')
    try {
      const session = sessionRef.current ?? await initializeMap()
      if (requestRef.current !== request) return
      if (!session) {
        setSearchStatus('error')
        return
      }
      if (result?.keyword !== keyword) {
        clearMarkers(session)
        setSelectedId(null)
        setResult(null)
      }

      const data = await searchKakaoPlaces(session.places, session.sdk.services.Status, keyword, page)
      if (requestRef.current !== request) return
      displayPlaces(session, data.places)
      setSelectedId(null)
      if (resultList.current) resultList.current.scrollTop = 0
      setResult({ ...request, ...data })
      setSearchStatus('ready')
    } catch {
      if (requestRef.current === request) setSearchStatus('error')
    } finally {
      if (requestRef.current === request) requestRef.current = null
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void search(input.trim(), 1)
  }

  return (
    <section className="card home-map-panel" aria-labelledby="home-map-title">
      <div className="home-map-heading">
        <h2 id="home-map-title">{onClose ? '지도 (장소 검색)' : '장소 검색'}</h2>
        <div className="home-map-heading-actions">
          <a className="home-action" href="https://map.kakao.com/" target="_blank"
            rel="noopener noreferrer" aria-label="상세검색 (새 탭에서 카카오맵 열기)">상세검색</a>
          {onClose && <button type="button" className="home-action home-map-close" onClick={onClose}>닫기</button>}
        </div>
      </div>
      <form className="home-map-search" role="search" aria-label="지도 장소 검색" onSubmit={submit}>
        <input type="search" value={input} onChange={event => setInput(event.target.value)}
          placeholder="장소명, 지역명, 주소" aria-label="장소 검색어" />
        <button type="submit" className="home-action" disabled={!input.trim()}>검색</button>
      </form>
      <div className="home-map-frame">
        <div ref={mapElement} className="home-map-canvas" role="region" aria-label="카카오 지도" />
        {mapStatus !== 'ready' && <p className="home-map-placeholder" role="status">{kakaoMapStatus[mapStatus]}</p>}
      </div>
      <div className="home-map-results" aria-busy={searchStatus === 'loading'}>
        {searchStatus === 'ready' && result?.places.length === 0 && <p role="status">검색 결과가 없습니다.</p>}
        {result && result.places.length > 0 && <>
          <ul ref={resultList} className="home-map-result-list" aria-label="장소 검색 결과">
            {result.places.map(place => (
              <li key={place.id}>
                <button type="button" aria-pressed={selectedId === place.id} onClick={() => {
                  if (sessionRef.current) selectPlace(sessionRef.current, place)
                }}>
                  <strong>{place.name}</strong>
                  <span>{place.category || '카테고리 정보 없음'}</span>
                  <span>{place.address || '주소 정보 없음'}</span>
                </button>
              </li>
            ))}
          </ul>
          {(result.hasPrevPage || result.hasNextPage) && <div className="home-map-pagination" role="group" aria-label="검색 결과 페이지">
            <button type="button" className="home-action" disabled={!result.hasPrevPage || searchStatus === 'loading'}
              onClick={() => void search(result.keyword, result.page - 1)}>이전</button>
            <span aria-live="polite">{result.page}페이지</span>
            <button type="button" className="home-action" disabled={!result.hasNextPage || searchStatus === 'loading'}
              onClick={() => void search(result.keyword, result.page + 1)}>다음</button>
          </div>}
        </>}
      </div>
      {searchStatus === 'loading' && <p className="home-map-status" role="status">장소를 검색하는 중입니다.</p>}
      {searchStatus === 'error' && <p className="home-map-status" role="status">
        {mapStatus === 'missing-key' ? '카카오맵 설정을 완료한 후 검색해 주세요.' : '장소 검색에 실패했습니다. 다시 시도해 주세요.'}
      </p>}
    </section>
  )
}
