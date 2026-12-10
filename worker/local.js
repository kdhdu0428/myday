import { handleHolidayRequest } from './holidays.js'

export default {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/api/holidays') {
      return handleHolidayRequest(request, env, ctx)
    }
    return new Response('Not found', { status: 404 })
  },
}
