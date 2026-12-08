import type { IconName } from '../components/Icon'

type WeatherCondition = { label: string; icon: IconName }

const conditions: Partial<Record<number, WeatherCondition>> = {
  0: { label: '맑음', icon: 'sun' },
  1: { label: '대체로 맑음', icon: 'sun' },
  2: { label: '구름 조금', icon: 'partlyCloudy' },
  3: { label: '흐림', icon: 'cloud' },
  45: { label: '안개', icon: 'fog' },
  48: { label: '착빙 안개', icon: 'fog' },
  51: { label: '약한 이슬비', icon: 'droplet' },
  53: { label: '이슬비', icon: 'droplet' },
  55: { label: '강한 이슬비', icon: 'droplet' },
  56: { label: '약한 어는 이슬비', icon: 'droplet' },
  57: { label: '강한 어는 이슬비', icon: 'droplet' },
  61: { label: '약한 비', icon: 'droplet' },
  63: { label: '비', icon: 'droplet' },
  65: { label: '강한 비', icon: 'droplet' },
  66: { label: '약한 어는 비', icon: 'droplet' },
  67: { label: '강한 어는 비', icon: 'droplet' },
  71: { label: '약한 눈', icon: 'snow' },
  73: { label: '눈', icon: 'snow' },
  75: { label: '강한 눈', icon: 'snow' },
  77: { label: '싸락눈', icon: 'snow' },
  80: { label: '약한 소나기', icon: 'droplet' },
  81: { label: '소나기', icon: 'droplet' },
  82: { label: '매우 강한 소나기', icon: 'droplet' },
  85: { label: '약한 소낙눈', icon: 'snow' },
  86: { label: '강한 소낙눈', icon: 'snow' },
  95: { label: '뇌우', icon: 'thunder' },
  96: { label: '약한 우박을 동반한 뇌우', icon: 'thunder' },
  97: { label: '강한 뇌우', icon: 'thunder' },
  99: { label: '강한 우박을 동반한 뇌우', icon: 'thunder' },
}

export function getWeatherCondition(code: number): WeatherCondition {
  return conditions[code] ?? { label: '알 수 없는 날씨', icon: 'weatherUnknown' }
}
