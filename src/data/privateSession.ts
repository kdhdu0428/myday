let activeUserId: string | undefined
let requests = new AbortController()

export function setPrivateSession(userId: string | undefined) {
  if (userId === activeUserId) return
  requests.abort()
  requests = new AbortController()
  activeUserId = userId
}

export function privateRequest(userId: string | undefined, signal?: AbortSignal) {
  if (!userId || userId !== activeUserId) throw new DOMException('로그인이 필요합니다.', 'AbortError')
  return signal ? AbortSignal.any([signal, requests.signal]) : requests.signal
}
