import { useEffect, useState } from 'react'
import {
  fetchCurrentWeather, getCachedWeather, getWeatherLocation, readSessionWeather,
  saveSessionWeather, WEATHER_REFRESH_MS,
} from './currentWeather'
import type { CurrentWeather } from './currentWeather'

type WeatherState =
  | { status: 'loading' | 'consent' }
  | { status: 'ready'; weather: CurrentWeather }
  | { status: 'error'; message: string; weather?: CurrentWeather }

export function useCurrentWeather(enabled = true, sessionCacheKey?: string) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<WeatherState>(() => {
    const weather = enabled && sessionCacheKey ? readSessionWeather(sessionCacheKey) : undefined
    return weather ? { status: 'ready', weather } : { status: 'loading' }
  })

  const [latestWeather, setLatestWeather] = useState<CurrentWeather>()
  const [wasEnabled, setWasEnabled] = useState(enabled)
  if (wasEnabled !== enabled) {
    setWasEnabled(enabled)
    setState({ status: 'loading' })
    setLatestWeather(undefined)
    setAttempt(0)
  }

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller
    let refreshTimer: ReturnType<typeof setTimeout> | undefined
    let locationAuthorized = false
    function stop() {
      controller.abort()
      clearTimeout(refreshTimer)
    }

    async function load(requestPermission: boolean) {
      let lastWeather: CurrentWeather | undefined
      let canRefresh = false
      let refreshDelay = WEATHER_REFRESH_MS
      try {
        if (!window.isSecureContext) {
          throw new Error('보안 연결(HTTPS)에서 위치를 확인할 수 있습니다.')
        }
        if (!navigator.geolocation) {
          throw new Error('이 브라우저에서는 현재 위치를 확인할 수 없습니다.')
        }
        const permission = requestPermission
          ? undefined
          : await navigator.permissions?.query({ name: 'geolocation' }).catch(() => undefined)
        if (signal.aborted) return
        const sessionWeather = !requestPermission && sessionCacheKey
          ? readSessionWeather(sessionCacheKey)
          : undefined
        if (!requestPermission && permission?.state === 'denied') {
          throw new Error('위치 접근이 거부되었습니다. 브라우저에서 위치 접근을 허용한 뒤 다시 시도해 주세요.')
        }
        if (!requestPermission && permission?.state !== 'granted' &&
            !(permission === undefined && (locationAuthorized || sessionWeather))) {
          setState({ status: 'consent' })
          return
        }
        if (sessionWeather) {
          locationAuthorized = true
          canRefresh = true
          setLatestWeather(sessionWeather)
          setState({ status: 'ready', weather: sessionWeather })
          refreshDelay = Math.max(0, sessionWeather.fetchedAt + WEATHER_REFRESH_MS - Date.now())
          return
        }
        canRefresh = permission?.state === 'granted' || locationAuthorized
        setState({ status: 'loading' })
        const location = await getWeatherLocation()
        if (signal.aborted) return
        locationAuthorized = true
        canRefresh = true
        lastWeather = getCachedWeather(location)
        const weather = await fetchCurrentWeather(location, signal)
        if (signal.aborted) return
        if (sessionCacheKey) saveSessionWeather(sessionCacheKey, weather)
        setLatestWeather(weather)
        setState({ status: 'ready', weather })
        refreshDelay = Math.max(0, weather.fetchedAt + WEATHER_REFRESH_MS - Date.now())
      } catch (error) {
        if (signal.aborted) return
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : '현재 날씨를 확인할 수 없습니다.',
          weather: lastWeather,
        })
      } finally {
        if (!signal.aborted && canRefresh) {
          refreshTimer = setTimeout(() => { void load(false) }, refreshDelay)
        }
      }
    }

    // Let the development Strict Mode cleanup run before requesting location.
    queueMicrotask(() => {
      if (!signal.aborted) void load(attempt > 0)
    })
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [attempt, enabled, sessionCacheKey])

  function retry() {
    setState({ status: 'loading' })
    setAttempt(count => count + 1)
  }

  return { state, latestWeather, retry }
}
