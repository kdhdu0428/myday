import { useEffect, useState } from 'react'
import { fetchCurrentWeather, getCachedWeather, getWeatherLocation, WEATHER_REFRESH_MS } from '../data/currentWeather'
import type { CurrentWeather } from '../data/currentWeather'
import { getWeatherCondition } from '../data/weatherCodes'
import { Icon } from './Icon'

type WeatherState =
  | { status: 'loading' | 'consent' }
  | { status: 'ready'; weather: CurrentWeather }
  | { status: 'error'; message: string; weather?: CurrentWeather }

export function WeatherCard() {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<WeatherState>({ status: 'loading' })

  useEffect(() => {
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
        if (!requestPermission && permission?.state === 'denied') {
          throw new Error('위치 접근이 거부되었습니다. 브라우저에서 위치 접근을 허용한 뒤 다시 시도해 주세요.')
        }
        if (!requestPermission && permission?.state !== 'granted' &&
            !(permission === undefined && locationAuthorized)) {
          setState({ status: 'consent' })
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
  }, [attempt])

  const weather = 'weather' in state ? state.weather : undefined
  const condition = weather && getWeatherCondition(weather.code)

  return (
    <div>
      <section className="card weather-card" aria-labelledby="weather-title">
        <div>
          <h2 id="weather-title">오늘의 날씨</h2>
          <div role="status">
            {weather && condition && (
              <div className="weather-reading">
                <p className="temperature">{Math.round(weather.temperature)}°C</p>
                <p className="weather-condition">{condition.label}</p>
              </div>
            )}
            {state.status === 'loading' && <p className="weather-status">현재 날씨를 확인하고 있습니다.</p>}
            {state.status === 'consent' && <p className="weather-status">현재 위치의 날씨를 조회하기 위해 위치를 사용합니다.</p>}
            {state.status === 'error' && (
              <p className="weather-status">{weather ? '마지막 조회 데이터 · ' : ''}{state.message}</p>
            )}
          </div>
          {(state.status === 'consent' || state.status === 'error') && (
            <button type="button" className="weather-action" onClick={() => {
              setState({ status: 'loading' })
              setAttempt(count => count + 1)
            }}>
              {state.status === 'consent' ? '현재 위치로 날씨 보기' : '다시 시도'}
            </button>
          )}
        </div>
        {condition && <span className="weather-icon" data-icon={condition.icon}><Icon name={condition.icon} /></span>}
      </section>
      <small className="weather-source">
        날씨 데이터 <a href="https://open-meteo.com/" rel="noreferrer">Open-Meteo</a>
        {' · '}<a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer">CC BY 4.0</a>
        {' · '}기온 반올림
      </small>
    </div>
  )
}
