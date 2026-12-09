import { supabase } from './supabase'

export const nicknameInUse = '중복된 닉네임입니다'
export const nicknameCheckFailed = '닉네임을 확인하지 못했습니다. 다시 시도해 주세요.'

export async function isNicknameAvailable(nickname: string) {
  const result = await supabase?.rpc('is_nickname_available', { candidate: nickname })
  if (result?.error || typeof result?.data !== 'boolean') throw new Error(nicknameCheckFailed)
  return result.data
}
