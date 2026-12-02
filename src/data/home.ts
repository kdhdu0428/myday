import type { IconName } from '../components/Icon'

export type Task = { completed: boolean }

export type DiaryEntry = {
  id: string
  title: string
  date: string
  body: string
}

export const sampleDate = '2026-12-01'

export const weatherIcons = {
  맑음: 'sun',
  흐림: 'cloud',
  비: 'droplet',
} as const satisfies Record<string, IconName>

export const sampleWeather: { temperature: number; condition: keyof typeof weatherIcons } = {
  temperature: 8,
  condition: '맑음',
}

export const tasks: Task[] = [
  { completed: true },
  { completed: true },
  { completed: true },
  { completed: false },
  { completed: false },
]

export const taskCategories = [
  { id: 'today', title: '오늘 할 일', count: 2, icon: 'tasks', tone: 'purple' },
  { id: 'tomorrow', title: '내일 할 일', count: 1, icon: 'calendarNext', tone: 'pink' },
  { id: 'weekly', title: '주간 할 일', count: 5, icon: 'calendar', tone: 'green' },
  { id: 'priority', title: '핵심 업무', count: 2, icon: 'star', tone: 'yellow' },
  { id: 'shared', title: '공유 일정 및 업무', count: 1, icon: 'users', tone: 'blue' },
  { id: 'projects', title: '프로젝트 진행사항 정리', count: 3, icon: 'chart', tone: 'peach' },
] as const satisfies readonly {
  id: string
  title: string
  count: number
  icon: IconName
  tone: string
}[]

export type TaskCategory = (typeof taskCategories)[number]

export const diaryEntries: DiaryEntry[] = [
  {
    id: 'winter-walk',
    title: '겨울의 문턱에서',
    date: '2026-11-30',
    body: '점심을 먹고 동네를 한 바퀴 걸었다. 공기는 차가웠지만 햇빛이 닿는 길은 따뜻했다. 내일도 잠깐은 밖으로 나가봐야겠다.',
  },
  {
    id: 'slow-sunday',
    title: '느긋한 일요일',
    date: '2026-11-29',
    body: '따뜻한 차를 마시며 밀린 책을 읽었다. 해가 지기 전에 책상을 정리하고 다음 주에 하고 싶은 일을 몇 가지 적었다.',
  },
]
