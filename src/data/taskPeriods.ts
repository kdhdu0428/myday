export const taskListHref = '?view=tasks'

const koreanDate = new Intl.DateTimeFormat('en', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getTaskPeriods(now: Date) {
  const parts = Object.fromEntries(koreanDate.formatToParts(now).map(({ type, value }) => [type, value]))
  const today = `${parts.year}-${parts.month}-${parts.day}`

  function dateAfter(days: number) {
    const date = new Date(`${today}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() + days)
    return date.toISOString().slice(0, 10)
  }

  const tomorrow = dateAfter(1)
  return {
    today: [today, today],
    tomorrow: [tomorrow, tomorrow],
    weekly: [today, dateAfter(6)],
  } as const
}

export function isDueInPeriod(date: string | null, [start, end]: readonly [string, string]) {
  return date !== null && date >= start && date <= end
}

export function getTaskWeek(selectedDate: string | null, today: string) {
  const date = new Date(`${selectedDate ?? today}T00:00:00Z`)
  if (!Number.isFinite(+date) || (selectedDate !== null && date.toISOString().slice(0, 10) !== selectedDate)) {
    date.setTime(Date.parse(`${today}T00:00:00Z`))
  }

  const daysSinceMonday = (date.getUTCDay() + 6) % 7
  date.setUTCDate(date.getUTCDate() - daysSinceMonday)
  const monday = date.toISOString().slice(0, 10)
  date.setUTCDate(date.getUTCDate() + 6)
  return [monday, date.toISOString().slice(0, 10)] as const
}
