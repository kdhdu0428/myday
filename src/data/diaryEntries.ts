import { supabase } from './supabase'

export const diaryWeatherOptions = ['맑음', '흐림', '비', '눈'] as const
export type DiaryWeather = (typeof diaryWeatherOptions)[number]

export type DiaryEntry = {
  id: string
  date: string
  weather: DiaryWeather | null
  emotion_diary: string | null
  gratitude_diary: string | null
}

type DiaryInput = Omit<DiaryEntry, 'id'>
const columns = 'id,date,weather,emotion_diary,gratitude_diary'

function diaryTable() {
  if (!supabase) throw new Error('Supabase 연결 설정을 확인해 주세요.')
  return supabase.from('diaries')
}

export async function fetchDiaryEntries(date: string, signal: AbortSignal): Promise<DiaryEntry[]> {
  const entries: DiaryEntry[] = []
  const pageSize = 100
  let lastId: string | undefined

  while (!signal.aborted) {
    const query = diaryTable().select(columns).eq('date', date).order('id').limit(pageSize).abortSignal(signal)
    const { data, error } = await (lastId ? query.gt('id', lastId) : query)
    if (error) throw error
    entries.push(...data)
    if (data.length < pageSize) break
    lastId = data[data.length - 1].id
  }

  return entries
}

export async function persistDiaryEntry(input: DiaryInput, id: string | null) {
  const values = { ...input, status: 'completed' }
  const table = diaryTable()
  const query = id ? table.update(values).eq('id', id) : table.insert(values)
  const { error } = await query.select('id').single()
  if (error) throw error
}

export async function removeDiaryEntry(id: string) {
  const { error } = await diaryTable().delete().eq('id', id).select('id').single()
  if (error) throw error
}
