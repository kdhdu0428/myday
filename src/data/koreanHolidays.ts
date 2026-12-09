type HolidaysByDate = ReadonlyMap<string, readonly string[]>

export const noHolidays: HolidaysByDate = new Map()

const cacheDuration = 24 * 60 * 60 * 1000
const cache = new Map<number, { holidays: HolidaysByDate; expiresAt: number }>()
const pending = new Map<number, Promise<HolidaysByDate>>()
const koreanNames = new Map([
  ["New Year's Day", '신정'],
  ['Lunar New Year', '설날'],
  ['Independence Movement Day', '삼일절'],
  ['Labour Day', '노동절'],
  ["Children's Day", '어린이날'],
  ["Buddha's Birthday", '부처님오신날'],
  ['Memorial Day', '현충일'],
  ['Constitution Day', '제헌절'],
  ['Liberation Day', '광복절'],
  ['Chuseok', '추석'],
  ['National Foundation Day', '개천절'],
  ['Hangul Day', '한글날'],
  ['Christmas Day', '성탄절'],
  ['Presidential Election Day', '대통령 선거일'],
  ['Legislative Election Day', '국회의원 선거일'],
  ['Local Election Day', '전국동시지방선거일'],
  ['Temporary Public Holiday', '임시공휴일'],
  ['Substitute Holiday', '대체공휴일'],
  ['Substitute Public Holiday', '대체공휴일'],
])

function isDateInYear(date: unknown, year: number): date is string {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const [dateYear, month, day] = date.split('-').map(Number)
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const monthLengths = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return dateYear === year && day >= 1 && day <= monthLengths[month - 1]
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string' && item.trim())
}

function parseHolidays(data: unknown, year: number): HolidaysByDate {
  if (!Array.isArray(data)) throw new Error('Invalid holiday response')

  const namesByDate = new Map<string, Set<string>>()
  for (const item of data) {
    if (!item || typeof item !== 'object') continue
    const { date, name, countryCode, nationalHoliday, subdivisionCodes, holidayTypes } =
      item as Record<string, unknown>
    if (!isDateInYear(date, year) || typeof name !== 'string' || !name.trim() ||
        countryCode !== 'KR' || nationalHoliday !== true ||
        (subdivisionCodes !== null && (!isStringArray(subdivisionCodes) || subdivisionCodes.length > 0)) ||
        !isStringArray(holidayTypes) || !holidayTypes.includes('Public')) continue

    const originalName = name.trim()
    const names = namesByDate.get(date) ?? new Set<string>()
    names.add(koreanNames.get(originalName.replaceAll('’', "'")) ?? originalName)
    namesByDate.set(date, names)
  }
  return new Map([...namesByDate].map(([date, names]) => [date, [...names]]))
}

export async function fetchKoreanHolidays(year: number): Promise<HolidaysByDate> {
  if (!Number.isInteger(year) || year < 1 || year > 9999) return noHolidays

  const cached = cache.get(year)
  if (cached && cached.expiresAt > Date.now()) return cached.holidays
  const existingRequest = pending.get(year)
  if (existingRequest) return existingRequest

  const request = fetch(`https://nagerholidays.com/api/v4/Holidays/KR/${year}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-cache',
    signal: AbortSignal.timeout(10_000),
  }).then(async response => {
    if (!response.ok) throw new Error(`Holiday request failed: ${response.status}`)
    const holidays = parseHolidays(await response.json(), year)
    cache.set(year, { holidays, expiresAt: Date.now() + cacheDuration })
    return holidays
  }).finally(() => {
    pending.delete(year)
  })

  pending.set(year, request)
  return request
}
