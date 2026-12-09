export const WEATHER_REFRESH_MS = 30 * 60 * 1000

type WeatherLocation = { latitude: string; longitude: string }

export type CurrentWeather = {
  temperature: number
  code: number
  fetchedAt: number
}

export function readSessionWeather(key: string): CurrentWeather | undefined {
  try {
    const weather: Partial<CurrentWeather> | null = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (!weather) return
    const { temperature, code, fetchedAt } = weather
    const now = Date.now()
    if (typeof temperature === 'number' && Number.isFinite(temperature) &&
        typeof code === 'number' && Number.isInteger(code) &&
        typeof fetchedAt === 'number' && Number.isFinite(fetchedAt) &&
        fetchedAt <= now && now - fetchedAt < WEATHER_REFRESH_MS) {
      return { temperature, code, fetchedAt }
    }
  } catch {
    // Weather remains available when session storage is blocked.
  }
}

export function saveSessionWeather(key: string, weather: CurrentWeather) {
  try {
    sessionStorage.setItem(key, JSON.stringify(weather))
  } catch {
    // Weather remains available when session storage is blocked.
  }
}

let cached: { location: WeatherLocation; weather: CurrentWeather } | undefined
const pending = new Map<string, {
  controller: AbortController
  promise: Promise<CurrentWeather>
  consumers: number
}>()

export function getWeatherLocation(): Promise<WeatherLocation> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: coords.latitude.toFixed(2),
        longitude: coords.longitude.toFixed(2),
      }),
      error => {
        const message = error.code === 1
          ? '위치 접근이 거부되었습니다. 브라우저에서 위치 접근을 허용한 뒤 다시 시도해 주세요.'
          : error.code === 3
            ? '위치 확인 시간이 초과되었습니다.'
            : '현재 위치를 확인할 수 없습니다.'
        reject(new Error(message))
      },
      { enableHighAccuracy: false, maximumAge: 0, timeout: 10_000 },
    )
  })
}

export function getCachedWeather(location: WeatherLocation) {
  if (cached?.location.latitude === location.latitude &&
      cached.location.longitude === location.longitude) return cached.weather
}

export async function fetchCurrentWeather(location: WeatherLocation, signal: AbortSignal) {
  signal.throwIfAborted()
  const previous = getCachedWeather(location)
  if (previous && Date.now() - previous.fetchedAt < WEATHER_REFRESH_MS) return previous

  const key = `${location.latitude},${location.longitude}`
  let request = pending.get(key)
  if (!request) {
    const controller = new AbortController()
    const promise = requestCurrentWeather(location, controller.signal).finally(() => {
      if (pending.get(key)?.controller === controller) pending.delete(key)
    })
    request = { controller, promise, consumers: 0 }
    pending.set(key, request)
  }

  const sharedRequest = request
  sharedRequest.consumers += 1
  return new Promise<CurrentWeather>((resolve, reject) => {
    function release() {
      signal.removeEventListener('abort', abort)
      sharedRequest.consumers -= 1
    }

    function abort() {
      release()
      if (sharedRequest.consumers === 0 && pending.get(key) === sharedRequest) {
        pending.delete(key)
        sharedRequest.controller.abort()
      }
      reject(signal.reason)
    }

    signal.addEventListener('abort', abort, { once: true })
    sharedRequest.promise.then(
      weather => {
        if (signal.aborted) return
        release()
        resolve(weather)
      },
      error => {
        if (signal.aborted) return
        release()
        reject(error)
      },
    )
  })
}

async function requestCurrentWeather(location: WeatherLocation, signal: AbortSignal) {
  const params = new URLSearchParams({
    ...location,
    current: 'temperature_2m,weather_code',
    temperature_unit: 'celsius',
    timezone: 'auto',
  })
  const timeout = AbortSignal.timeout(10_000)
  const requestSignal = AbortSignal.any([signal, timeout])
  const networkMessage = '날씨에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  let response: Response
  let payload: { current?: { temperature_2m?: unknown; weather_code?: unknown } } | null
  try {
    response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: requestSignal,
    })
    payload = response.ok ? await response.json() : null
    requestSignal.throwIfAborted()
  } catch (error) {
    signal.throwIfAborted()
    if (timeout.aborted) throw new Error('날씨 응답 시간이 초과되었습니다.')
    if (error instanceof SyntaxError) throw new Error('날씨 응답 형식이 올바르지 않습니다.')
    throw new Error(networkMessage)
  }

  if (response.status === 429) throw new Error('날씨 조회 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.')
  if (!response.ok) throw new Error(networkMessage)
  const temperature = payload?.current?.temperature_2m
  const code = payload?.current?.weather_code
  if (typeof temperature !== 'number' || !Number.isFinite(temperature) ||
      typeof code !== 'number' || !Number.isInteger(code)) {
    throw new Error('날씨 응답에 유효한 기온 또는 날씨 정보가 없습니다.')
  }
  const weather = { temperature, code, fetchedAt: Date.now() }
  cached = { location, weather }
  return weather
}
