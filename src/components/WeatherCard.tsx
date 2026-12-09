import { useContext } from 'react'
import { AuthUserContext } from '../data/authUser'
import { useCurrentWeather } from '../data/useCurrentWeather'
import { getWeatherCondition } from '../data/weatherCodes'
import { Icon } from './Icon'

export function WeatherCard() {
  const user = useContext(AuthUserContext)
  const { state, retry } = useCurrentWeather(true, user ? `home-weather:${user.id}` : undefined)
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
            <button type="button" className="weather-action" onClick={retry}>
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
