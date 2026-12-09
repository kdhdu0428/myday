type Coordinates = { getLat(): number; getLng(): number }
type Bounds = { extend(position: Coordinates): void }
type ZoomControl = object
export type KakaoMap = {
  setCenter(position: Coordinates): void
  setLevel(level: number): void
  setBounds(bounds: Bounds, top: number, right: number, bottom: number, left: number): void
  addControl(control: ZoomControl, position: number): void
  removeControl(control: ZoomControl): void
  relayout(): void
}
export type KakaoMarker = {
  setMap(map: KakaoMap | null): void
  setOpacity(opacity: number): void
  setZIndex(index: number): void
}

type InfoWindow = {
  setContent(content: HTMLElement): void
  open(map: KakaoMap, marker: KakaoMarker): void
  close(): void
}
type Pagination = { hasNextPage: boolean; hasPrevPage: boolean }
type Places = {
  keywordSearch(keyword: string, callback: (data: unknown, status: string, pagination: Pagination) => void,
    options: { page: number }): void
}

export type KakaoMaps = {
  Map: new (container: HTMLElement, options: { center: Coordinates; level: number; scrollwheel: boolean }) => KakaoMap
  StaticMap: new (container: HTMLElement, options: { center: Coordinates; level: number; marker: true }) => object
  LatLng: new (latitude: number, longitude: number) => Coordinates
  LatLngBounds: new () => Bounds
  Marker: new (options: { map: KakaoMap; position: Coordinates; clickable: boolean }) => KakaoMarker
  InfoWindow: new () => InfoWindow
  ZoomControl: new () => ZoomControl
  ControlPosition: { RIGHT: number }
  event: {
    addListener(marker: KakaoMarker, event: 'click', listener: () => void): void
    removeListener(marker: KakaoMarker, event: 'click', listener: () => void): void
  }
  services: {
    Places: new () => Places
    Status: { OK: string; ZERO_RESULT: string }
  }
}

export type KakaoPlace = {
  id: string
  name: string
  category: string
  address: string
  latitude: number
  longitude: number
}

let sdkRequest: Promise<KakaoMaps> | undefined
const timeoutMs = 12_000

export class KakaoSdkError extends Error {
  readonly reason: 'missing-key' | 'authentication' | 'domain' | 'services' | 'load'

  constructor(reason: KakaoSdkError['reason']) {
    super('Kakao Maps SDK: ' + reason)
    this.reason = reason
  }
}

async function diagnoseSdkFailure(url: string): Promise<KakaoSdkError> {
  try {
    // Script error events hide HTTP details. Try reading the provider response only after a failure.
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) })
    if (!response.ok) {
      const body = await response.json() as { msg?: unknown } | null
      const message = typeof body?.msg === 'string' ? body.msg : ''
      if (/domain mismatched|registered web domains/i.test(message)) return new KakaoSdkError('domain')
      if (/invalid.{0,12}app.?key|app.?key.*(?:invalid|deactivated|does not exist)|InvalidAppKey/i.test(message)) {
        return new KakaoSdkError('authentication')
      }
    }
  } catch {
    // Network and cross-origin failures may prevent reading the response.
  }
  return new KakaoSdkError('load')
}

export function loadKakaoMaps(key: string): Promise<KakaoMaps> {
  if (!key.trim()) return Promise.reject(new KakaoSdkError('missing-key'))
  if (sdkRequest) return sdkRequest

  sdkRequest = new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement('script')
    const params = new URLSearchParams({ appkey: key, libraries: 'services', autoload: 'false' })
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?${params}`
    script.async = true

    let settled = false
    function fail(reason: 'load' | 'services') {
      if (settled) return
      settled = true
      clearTimeout(timer)
      script.onload = null
      script.onerror = null
      script.remove()
      if (reason === 'services') {
        reject(new KakaoSdkError(reason))
        return
      }
      void diagnoseSdkFailure(script.src).then(reject)
    }

    const timer = setTimeout(() => fail('load'), timeoutMs)
    script.onerror = () => fail('load')
    script.onload = () => {
      const maps = (window as Window & { kakao?: { maps?: Partial<KakaoMaps> & {
        load?: (onReady: () => void) => void
      } } }).kakao?.maps
      if (!maps?.load) {
        fail('load')
        return
      }
      try {
        maps.load(() => {
          if (settled) return
          if (typeof maps.Map !== 'function') {
            fail('load')
            return
          }
          if (typeof maps.services?.Places !== 'function' ||
              typeof maps.services.Status?.OK !== 'string' || typeof maps.services.Status.ZERO_RESULT !== 'string') {
            fail('services')
            return
          }
          settled = true
          clearTimeout(timer)
          script.onload = null
          script.onerror = null
          resolve(maps as KakaoMaps)
        })
      } catch {
        fail('load')
      }
    }
    document.head.append(script)
  }).catch(error => {
    sdkRequest = undefined
    throw error
  })

  return sdkRequest
}

function readPlace(value: unknown): KakaoPlace | undefined {
  if (!value || typeof value !== 'object') return
  const { id, place_name, category_name, road_address_name, address_name, x, y } =
    value as Record<string, unknown>
  if (typeof id !== 'string' || !id || typeof place_name !== 'string' || !place_name.trim() ||
      typeof x !== 'string' || !x.trim() || typeof y !== 'string' || !y.trim()) return

  const latitude = Number(y)
  const longitude = Number(x)
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180) return

  const roadAddress = typeof road_address_name === 'string' ? road_address_name.trim() : ''
  return {
    id,
    name: place_name.trim(),
    category: typeof category_name === 'string' ? category_name.trim() : '',
    address: roadAddress || (typeof address_name === 'string' ? address_name.trim() : ''),
    latitude,
    longitude,
  }
}

export type KakaoSearchPage = Pagination & { places: KakaoPlace[] }

const pendingSearches = new WeakMap<Places, Map<string, Promise<KakaoSearchPage>>>()

export function searchKakaoPlaces(places: Places, statusCodes: KakaoMaps['services']['Status'],
  keyword: string, page: number): Promise<KakaoSearchPage> {
  const query = keyword.trim()
  const emptyPage = { places: [], hasNextPage: false, hasPrevPage: false }
  if (!query) return Promise.resolve(emptyPage)

  const pending = pendingSearches.get(places) ?? new Map<string, Promise<KakaoSearchPage>>()
  pendingSearches.set(places, pending)
  const key = JSON.stringify([query, page])
  const existing = pending.get(key)
  if (existing) return existing

  const request = new Promise<KakaoSearchPage>((resolve, reject) => {
    const fail = () => reject(new Error('Kakao place search failed'))
    const timer = setTimeout(fail, timeoutMs)
    try {
      places.keywordSearch(query, (data, status, pagination) => {
        clearTimeout(timer)
        if (status === statusCodes.ZERO_RESULT) {
          resolve(emptyPage)
          return
        }
        if (status !== statusCodes.OK || !Array.isArray(data) ||
            typeof pagination?.hasNextPage !== 'boolean' || typeof pagination.hasPrevPage !== 'boolean') {
          fail()
          return
        }
        const results = new Map<string, KakaoPlace>()
        for (const value of data) {
          const place = readPlace(value)
          if (place && !results.has(place.id)) results.set(place.id, place)
        }
        if (!results.size) {
          fail()
          return
        }
        resolve({
          places: [...results.values()],
          hasNextPage: pagination.hasNextPage,
          hasPrevPage: pagination.hasPrevPage,
        })
      }, { page })
    } catch {
      clearTimeout(timer)
      fail()
    }
  }).finally(() => pending.delete(key))
  pending.set(key, request)
  return request
}
