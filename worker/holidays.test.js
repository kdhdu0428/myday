import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchKoreanHolidays } from '../src/data/koreanHolidays.ts'
import { handleHolidayRequest as workerHandler } from './holidays.js'

const env = { KASI_SERVICE_KEY: 'fixture+key/=' }
const may = 'year=2026&month=05'
const request = (query, options) => new Request(`https://my-day.example/api/holidays?${query}`, options)
const handleHolidayRequest = (request, env) => workerHandler(request, env, { waitUntil: () => {} })
const record = (locdate, dateName, isHoliday = 'Y') => ({ locdate, dateName, isHoliday })
const json = (items, totalCount) => Response.json({
  response: { header: { resultCode: '00' }, body: { items, totalCount } },
})

function mockWorker(t, upstream) {
  const cache = new Map()
  t.mock.method(globalThis, 'fetch', upstream)
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: { default: {
      match: key => Promise.resolve(cache.get(key.url)?.clone()),
      put: async (key, response) => { cache.set(key.url, response.clone()) },
    } },
  })
  t.after(() => { delete globalThis.caches })
}

test('May 2026 JSON records, month cache normalization and concurrent requests', async t => {
  let calls = 0
  mockWorker(t, async (url, init) => {
    calls++
    assert.equal(url.searchParams.get('ServiceKey'), env.KASI_SERVICE_KEY)
    assert.equal(url.searchParams.get('solYear'), '2026')
    assert.equal(url.searchParams.get('solMonth'), '05')
    assert.deepEqual([...url.searchParams.keys()], ['ServiceKey', 'solYear', 'solMonth', 'pageNo', 'numOfRows', '_type'])
    assert.equal(init.headers, undefined)
    assert.equal(init.redirect, 'manual')
    assert.ok(init.signal instanceof AbortSignal)
    return json({ item: [
      record(20260505, '어린이날'), record(20260524, '부처님오신날'),
      record(20260525, '대체공휴일'), record(20260501, '제외 항목', 'N'),
    ] }, 4)
  })
  const responses = await Promise.all([
    handleHolidayRequest(request(may, { headers: { Cookie: 'private', Authorization: 'Bearer private' } }), env),
    handleHolidayRequest(request('month=5&year=2026&unused=1'), env),
  ])
  responses.push(await handleHolidayRequest(request(may), env))
  for (const response of responses) {
    assert.equal(response.headers.get('Cache-Control'), 'public, max-age=86400')
    assert.deepEqual(await response.json(), [
      { date: '2026-05-05', name: '어린이날' },
      { date: '2026-05-24', name: '부처님오신날' },
      { date: '2026-05-25', name: '대체공휴일' },
    ])
  }
  assert.equal(calls, 1)
})

test('XML temporary holiday, empty months and single JSON item across years', async t => {
  mockWorker(t, async url => {
    const yearMonth = url.searchParams.get('solYear') + url.searchParams.get('solMonth')
    if (yearMonth === '202501') return new Response(`<?xml version="1.0" encoding="UTF-8"?>
      <response><header><resultCode>00</resultCode></header><body><items>
      <item><locdate>20250127</locdate><dateName>임시공휴일</dateName><isHoliday>Y</isHoliday></item>
      </items><totalCount>1</totalCount></body></response>`)
    if (yearMonth === '202504') return new Response('<response><header><resultCode>00</resultCode></header><body><items/><totalCount>0</totalCount></body></response>')
    if (yearMonth === '202507') return json('', 0)
    return json({ item: record('20260101', '1월1일') }, '1')
  })
  for (const [month, result] of [
    ['year=2025&month=1', [{ date: '2025-01-27', name: '임시공휴일' }]],
    ['year=2025&month=4', []], ['year=2025&month=7', []],
    ['year=2026&month=1', [{ date: '2026-01-01', name: '1월1일' }]],
  ]) {
    assert.deepEqual(await (await handleHolidayRequest(request(month), env)).json(), result)
  }
})

test('validates inputs, handles failures without caching or exposing the key, and honors rate limits', async t => {
  const failures = [
    () => Response.redirect('https://redirect.example/', 302),
    () => new Response(env.KASI_SERVICE_KEY, { status: 503 }),
    () => Response.json({ response: { header: { resultCode: '30', resultMsg: env.KASI_SERVICE_KEY } } }),
    () => new Response(`<OpenAPI_ServiceResponse>${env.KASI_SERVICE_KEY}</OpenAPI_ServiceResponse>`),
    () => json({ item: record(20260505, '어린이날') }, 2),
    () => { throw new DOMException(env.KASI_SERVICE_KEY, 'TimeoutError') },
  ]
  let calls = 0
  mockWorker(t, async () => (failures[calls++] ?? (() => json('', 0)))())
  assert.equal((await handleHolidayRequest(request('year=2026&month=13'), env)).status, 400)
  assert.equal((await handleHolidayRequest(request('year=0000&month=1'), env)).status, 400)
  assert.equal((await handleHolidayRequest(request(`${may}&month=1`), env)).status, 400)
  assert.equal((await handleHolidayRequest(request(may, { method: 'POST' }), env)).status, 405)
  assert.equal((await handleHolidayRequest(request(may), {})).status, 503)
  const limited = await handleHolidayRequest(request(may), {
    ...env, KASI_RATE_LIMITER: { limit: async () => ({ success: false }) },
  })
  assert.equal(limited.status, 429)
  assert.equal(calls, 0)
  for (const _ of failures) {
    const response = await handleHolidayRequest(request(may), env)
    assert.equal(response.status, 502)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    assert.deepEqual(await response.json(), { error: 'Holiday lookup failed' })
  }
  assert.deepEqual(await (await handleHolidayRequest(request(may), env)).json(), [])
  assert.equal(calls, failures.length + 1)
})

test('calendar client requests distinct displayed months and can retry a failed month', async t => {
  const calendarRequests = []
  let decemberCalls = 0
  mockWorker(t, async (url, init) => {
    if (typeof url === 'string') {
      assert.ok(url.startsWith('/api/holidays?'))
      assert.equal(init.credentials, 'omit')
      calendarRequests.push(url)
      return handleHolidayRequest(new Request(new URL(url, 'https://my-day.example')), env)
    }
    const year = url.searchParams.get('solYear')
    if (year === '2025') {
      if (++decemberCalls === 1) return new Response(null, { status: 503 })
      return json({ item: record(20251225, '기독탄신일') }, 1)
    }
    return json({ item: [record(20260101, '1월1일'), record(20260101, '1월1일')] }, 2)
  })
  const [december, january] = await Promise.allSettled([
    fetchKoreanHolidays('2025-12'), fetchKoreanHolidays('2026-01'),
  ])
  assert.equal(december.status, 'rejected')
  assert.deepEqual(january, { status: 'fulfilled', value: new Map([['2026-01-01', ['1월1일']]]) })
  assert.deepEqual(await fetchKoreanHolidays('2025-12'), new Map([['2025-12-25', ['기독탄신일']]]))
  assert.deepEqual(calendarRequests, [
    '/api/holidays?year=2025&month=12', '/api/holidays?year=2026&month=01', '/api/holidays?year=2025&month=12',
  ])
})
