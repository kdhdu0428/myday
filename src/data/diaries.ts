import { useEffect, useState } from 'react'
import { personalDiarySamples } from './calendar'

export const moods = [
  { label: '매우 좋음', emoji: '😄' },
  { label: '좋음', emoji: '🙂' },
  { label: '보통', emoji: '😐' },
  { label: '나쁨', emoji: '🙁' },
  { label: '매우 나쁨', emoji: '😢' },
] as const

export type Mood = (typeof moods)[number]['label']

export type SavedDiary = {
  id: string
  date: string
  title?: string
  emotion: string
  gratitude: string
  mood: Mood | ''
}

const storageKey = 'my-day.saved-diaries'
const storageChangedEvent = 'my-day:diaries-changed'

export function diaryDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function writeSavedDiaries(entries: SavedDiary[]) {
  localStorage.setItem(storageKey, JSON.stringify({ entries }))
  window.dispatchEvent(new Event(storageChangedEvent))
}

export function readSavedDiaries(): SavedDiary[] {
  const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
  if (Array.isArray(stored)) {
    const entries: SavedDiary[] = stored
    const samples: SavedDiary[] = personalDiarySamples
      .filter(sample => !entries.some(entry => entry.id === sample.id))
      .map(sample => ({
        id: sample.id,
        date: diaryDateKey(new Date(sample.start)),
        title: sample.title,
        emotion: '',
        gratitude: '',
        mood: '',
      }))
    const migrated = [...entries, ...samples]
    writeSavedDiaries(migrated)
    return migrated
  }
  if (!Array.isArray(stored?.entries)) throw new Error('저장된 일기 형식이 올바르지 않습니다.')
  return stored.entries
}

export function useSavedDiaries(enabled = true) {
  const [entries, setEntries] = useState<SavedDiary[] | null | undefined>(undefined)

  useEffect(() => {
    if (!enabled) return

    function refresh() {
      try {
        setEntries(readSavedDiaries())
      } catch {
        setEntries(null)
      }
    }

    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) refresh()
    }

    refresh()
    window.addEventListener(storageChangedEvent, refresh)
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', refresh)
    return () => {
      window.removeEventListener(storageChangedEvent, refresh)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', refresh)
    }
  }, [enabled])

  return entries
}
