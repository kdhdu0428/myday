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
  sample('p1', 'event', '도서관에 책 반납하기', 0),
  sample('p2', 'task', '이번 주 할 일 정리', 0),
  sample('p3', 'diary', '산책하며 보낸 오후', 0),
  sample('p4', 'event', '주말 나들이', 2, 2),
  sample('p5', 'task', '책상 정리하기', 3),
  sample('p6', 'diary', '저녁에 읽은 책', 5),
]

export const sharedCalendars: {
  name: string
  members: number
  entries: CalendarEntry<keyof typeof sharedTypes>[]
}[] = [
  {
    name: '팀 캘린더',
    members: 5,
    entries: [
      sample('s1', 'project', '기획안 검토', 0, 4),
      sample('s2', 'meeting', '주간 회의', 0),
      sample('s3', 'work', '회의록 정리', 0, 2),
      sample('s4', 'meeting', '디자인 검토 회의', 0),
      sample('s5', 'work', '자료 공유', 4, 3),
      sample('s6', 'project', '초안 정리', 5),
    ],
  },
  {
    name: '스터디 캘린더',
    members: 3,
    entries: [
      sample('s7', 'meeting', '스터디 모임', 0),
      sample('s8', 'work', '발표 자료 준비', 1, 3),
      sample('s9', 'project', '공동 과제', 4, 3),
    ],
  },
]
