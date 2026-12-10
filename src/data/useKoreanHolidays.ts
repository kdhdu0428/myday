import { useEffect, useState } from 'react'
import { fetchKoreanHolidays, noHolidays } from './koreanHolidays'

function monthKey(day: Date) {
  const year = String(day.getFullYear()).padStart(4, '0')
  const month = String(day.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function useKoreanHolidays(month: Date, weeks: Date[][]) {
  const first = monthKey(weeks[0][0])
  const current = monthKey(month)
  const last = monthKey(weeks[weeks.length - 1][6])
  const range = [...new Set([current, first, last])].join(',')
  const [result, setResult] = useState<{ range: string; holidays: typeof noHolidays }>()

  useEffect(() => {
    let active = true
    const holidays = new Map<string, readonly string[]>()
    for (const key of range.split(',')) {
      void fetchKoreanHolidays(key).then(monthHolidays => {
        if (!active) return
        for (const [date, names] of monthHolidays) holidays.set(date, names)
        setResult({ range, holidays: new Map(holidays) })
      }).catch(() => {
        // A failed holiday lookup does not affect calendar records.
      })
    }
    return () => { active = false }
  }, [range])

  return result?.range === range ? result.holidays : noHolidays
}
