import { useContext, useEffect, useState } from 'react'
import { AuthUserContext } from './authUser'
import { privateRequest } from './privateSession'
import { supabase } from './supabase'

export const diaryWeatherOptions = ['맑음', '흐림', '비', '눈'] as const
export type DiaryWeather = (typeof diaryWeatherOptions)[number]

export type DiaryEntry = {
  id: string
  date: string
  weather: DiaryWeather | null
  emotion_diary: string | null
  gratitude_diary: string | null
  status: DiaryStatus
  diary_places?: { kakao_place_id: string; display_name: string | null }[]
}

export type DiaryPlace = { id: string; displayName: string; address: string; latitude: number; longitude: number }

export type DiaryStatus = 'draft' | 'completed'
type DiaryInput = Omit<DiaryEntry, 'id' | 'status' | 'diary_places'>
const columns = 'id,date,weather,emotion_diary,gratitude_diary,status'

function diaryTable() {
  if (!supabase) throw new Error('Supabase 연결 설정을 확인해 주세요.')
  return supabase.from('diaries')
}

export async function fetchDiaryEntries(userId: string, date: string | null, signal: AbortSignal,
  { completedOnly = false, includePlaces = false } = {}): Promise<DiaryEntry[]> {
  signal = privateRequest(userId, signal)
  const entries: DiaryEntry[] = []
  const pageSize = 100
  let lastId: string | undefined

  while (!signal.aborted) {
    const table = diaryTable()
    const selection = includePlaces ? table.select(`${columns},diary_places(kakao_place_id,display_name)`) : table.select(columns)
    const query = selection.eq('user_id', userId).order('id').limit(pageSize).abortSignal(signal)
    if (date) query.eq('date', date)
    if (completedOnly) query.eq('status', 'completed')
    const { data, error } = await (lastId ? query.gt('id', lastId) : query)
    if (error) throw error
    entries.push(...data)
    if (data.length < pageSize) break
    lastId = data[data.length - 1].id
  }

  return entries.sort((first, second) => second.date.localeCompare(first.date))
}

export async function fetchDiaryEntry(userId: string, id: string, signal: AbortSignal): Promise<DiaryEntry | null> {
  const { data, error } = await diaryTable().select(columns).eq('id', id).eq('user_id', userId)
    .abortSignal(privateRequest(userId, signal)).maybeSingle()
  if (error) throw error
  return data
}

export async function persistDiaryEntry(userId: string | undefined, input: DiaryInput, id: string,
  isNew: boolean, status: DiaryStatus, places: DiaryPlace[]) {
  const signal = privateRequest(userId)
  if (!supabase) throw new Error('Supabase 연결 설정을 확인해 주세요.')
  const { error } = await supabase.rpc('save_diary_with_named_places', {
    p_id: id,
    p_is_new: isNew,
    p_date: input.date,
    p_weather: input.weather,
    p_emotion: input.emotion_diary,
    p_gratitude: input.gratitude_diary,
    p_status: status,
    p_places: places.map(place => ({ kakao_place_id: place.id, display_name: place.displayName })),
  }).abortSignal(signal)
  signal.throwIfAborted()
  if (error) throw error
}

export async function removeDiaryEntry(userId: string | undefined, id: string) {
  const signal = privateRequest(userId)
  const { error } = await diaryTable().delete().eq('id', id).eq('user_id', userId).select('id').abortSignal(signal).single()
  signal.throwIfAborted()
  if (error) throw error
}

export function useCompletedDiaries(enabled = true) {
  const userId = useContext(AuthUserContext)?.id
  const [entries, setEntries] = useState<DiaryEntry[] | null>()

  useEffect(() => {
    if (!enabled || !userId) return
    const request = new AbortController()
    fetchDiaryEntries(userId, null, request.signal, { completedOnly: true }).then(
      rows => { if (!request.signal.aborted) setEntries(rows) },
      () => { if (!request.signal.aborted) setEntries(null) },
    )
    return () => request.abort()
  }, [enabled, userId])

  return enabled ? entries : undefined
}
