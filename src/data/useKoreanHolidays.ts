import { useEffect, useState } from 'react'
import { fetchKoreanHolidays, noHolidays } from './koreanHolidays'

export function useKoreanHolidays(month: Date) {
  const year = month.getFullYear()
  const [result, setResult] = useState<{ year: number; holidays: typeof noHolidays }>()

  useEffect(() => {
    let active = true

    void fetchKoreanHolidays(month.getFullYear()).catch(() => noHolidays).then(holidays => {
      if (active) setResult({ year: month.getFullYear(), holidays })
    })

    return () => { active = false }
  }, [month])

  return result?.year === year ? result.holidays : noHolidays
}
