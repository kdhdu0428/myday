export const personalTypes = {
  event: { label: '개인 일정', tone: 'green' },
  task: { label: '할 일', tone: 'blue' },
  diary: { label: '일기', tone: 'beige' },
}

export const sharedTypes = {
  project: { label: '프로젝트', tone: 'green' },
  meeting: { label: '회의', tone: 'blue' },
  work: { label: '업무', tone: 'beige' },
}

export type CalendarEntry<Type extends string = string> = {
  id: string
  title: string
  type: Type
  start: number
  end: number
}

export const calendarToday = new Date()
calendarToday.setHours(0, 0, 0, 0)

export function monthDate(month: Date, day: number) {
  return new Date(month.getFullYear(), month.getMonth(), day)
}

const sampleDay = Math.min(calendarToday.getDate(), 24)

function sample<Type extends string>(
  id: string, type: Type, title: string, offset: number, duration = 1,
): CalendarEntry<Type> {
  return {
    id, type, title,
    start: +monthDate(calendarToday, sampleDay + offset),
    end: +monthDate(calendarToday, sampleDay + offset + duration - 1),
  }
}

export const personalEntries: CalendarEntry<keyof typeof personalTypes>[] = [
  sample('p4', 'event', '주말 나들이', 2, 2),
]

export const personalDiarySamples = [
  sample('p3', 'diary', '산책하며 보낸 오후', 0),
  sample('p6', 'diary', '저녁에 읽은 책', 5),
]

export const sharedCalendars = [
  { name: '팀 캘린더', memberNames: ['홍길동', '하니'] },
  { name: '스터디 캘린더', memberNames: ['rlaekdbs', 'rkdekgp'] },
]
