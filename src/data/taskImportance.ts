export const importanceSetupMessage = 'Supabase에 핵심 업무 설정을 적용해야 합니다.'

export function isImportanceColumnMissing(error: unknown) {
  return typeof error === 'object' && error !== null &&
    'code' in error && (error.code === '42703' || error.code === 'PGRST204') &&
    'message' in error && typeof error.message === 'string' && error.message.includes('is_important')
}
