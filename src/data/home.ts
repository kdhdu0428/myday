export type Task = { completed: boolean }

export type DiaryEntry = {
  id: string
  title: string
  date: string
  body: string
}

export const sampleDate = '2026-12-01'

export const sampleWeather = {
  temperature: 8,
  condition: '맑음',
  icon: 'sun',
} as const

export const tasks: Task[] = [
  { completed: true },
  { completed: true },
  { completed: true },
  { completed: false },
  { completed: false },
]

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
