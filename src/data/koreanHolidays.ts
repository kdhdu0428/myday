type HolidaysByDate = ReadonlyMap<string, readonly string[]>

export const noHolidays: HolidaysByDate = new Map()

const pending = new Map<string, Promise<HolidaysByDate>>()

function parseHolidays(data: unknown, month: string): HolidaysByDate {
  if (!Array.isArray(data)) throw new Error('Invalid holiday response')

  const namesByDate = new Map<string, Set<string>>()
  for (const item of data) {
    const { date, name } = item ?? {}
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !date.startsWith(`${month}-`) || typeof name !== 'string' || !name.trim()) {
      throw new Error('Invalid holiday record')
    }
    const names = namesByDate.get(date) ?? new Set<string>()
    names.add(name)
    namesByDate.set(date, names)
  }
  return new Map([...namesByDate].map(([date, names]) => [date, [...names]]))
}

export async function fetchKoreanHolidays(month: string): Promise<HolidaysByDate> {
  if (!/^(?!0000)\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) return noHolidays
  const existingRequest = pending.get(month)
  if (existingRequest) return existingRequest

  const [year, monthNumber] = month.split('-')
  const query = new URLSearchParams({ year, month: monthNumber })
  const request = fetch(`/api/holidays?${query}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10_000),
  }).then(async response => {
    if (!response.ok) throw new Error(`Holiday request failed: ${response.status}`)
    return parseHolidays(await response.json(), month)
  }).finally(() => {
    pending.delete(month)
  })

  pending.set(month, request)
  return request
}
