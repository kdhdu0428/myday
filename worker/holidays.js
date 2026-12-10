const endpoint = 'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo'
const cacheControl = 'public, max-age=86400'
const pending = new Map()
const xmlEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function xmlTag(xml, tag) {
  return xml?.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1].trim()
}

function xmlText(value) {
  return value?.replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, entity) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16))
    if (entity.startsWith('#')) return String.fromCodePoint(Number(entity.slice(1)))
    return xmlEntities[entity]
  })
}

function readXml(xml) {
  const root = xml.match(/^(?:<\?xml[^?]*\?>\s*)?<response>([\s\S]*)<\/response>$/)?.[1]
  const header = xmlTag(root, 'header')
  const body = xmlTag(root, 'body')
  const items = xmlTag(body, 'items') ?? ''
  const item = [...items.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, row]) => ({
    locdate: xmlTag(row, 'locdate'),
    dateName: xmlText(xmlTag(row, 'dateName')),
    isHoliday: xmlTag(row, 'isHoliday'),
  }))
  if (items.replace(/<item>[\s\S]*?<\/item>/g, '').trim()) throw new Error('Invalid holiday items')
  return {
    header: { resultCode: xmlTag(header, 'resultCode') },
    body: { totalCount: xmlTag(body, 'totalCount'), items: { item } },
  }
}

function parseHolidays(text, year, month, serviceKey) {
  const document = text.trim()
  const response = document.startsWith('<') ? readXml(document) : JSON.parse(document)?.response
  if (response?.header?.resultCode !== '00') throw new Error('KASI returned an error')

  const { totalCount, items } = response.body ?? {}
  const count = typeof totalCount === 'string' && /^\d+$/.test(totalCount) ? Number(totalCount) : totalCount
  const item = items?.item
  const empty = items == null || items === '' || (typeof items === 'object' && Object.keys(items).length === 0)
  const rows = Array.isArray(item) ? item : item ? [item] : empty ? [] : null
  if (!Number.isInteger(count) || rows?.length !== count) throw new Error('Incomplete holiday response')

  const lastDay = new Date(`${year}-${month}-01T00:00:00Z`)
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
  const holidays = []
  for (const row of rows) {
    const { locdate, dateName, isHoliday } = row ?? {}
    const rawDate = String(locdate)
    const day = Number(rawDate.slice(6))
    if (!/^\d{8}$/.test(rawDate) || !rawDate.startsWith(year + month) || day < 1 || day > lastDay.getUTCDate() ||
        typeof dateName !== 'string' || !dateName.trim() || !['Y', 'N'].includes(isHoliday)) {
      throw new Error('Invalid holiday record')
    }
    if (isHoliday === 'Y') {
      if (dateName.includes(serviceKey)) throw new Error('Invalid holiday name')
      holidays.push({ date: `${year}-${month}-${rawDate.slice(6)}`, name: dateName })
    }
  }
  return holidays
}

async function fetchHolidays(year, month, serviceKey) {
  const url = new URL(endpoint)
  url.search = new URLSearchParams({
    ServiceKey: serviceKey,
    solYear: year,
    solMonth: month,
    pageNo: '1',
    numOfRows: '100',
    _type: 'json',
  }).toString()
  // Use manual mode so older Workers can reject redirects without following them.
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(5_000) })
  if (!response.ok) throw new Error('KASI HTTP request failed')
  return parseHolidays(await response.text(), year, month, serviceKey)
}

function errorResponse(status, message, headers) {
  return Response.json({ error: message }, { status, headers: { ...headers, 'Cache-Control': 'no-store' } })
}

function holidayResponse(holidays) {
  return Response.json(holidays, { headers: { 'Cache-Control': cacheControl } })
}

export async function handleHolidayRequest(request, env, ctx) {
  if (request.method !== 'GET') return errorResponse(405, 'Method not allowed', { Allow: 'GET' })
  const url = new URL(request.url)
  const years = url.searchParams.getAll('year')
  const months = url.searchParams.getAll('month')
  const [year] = years
  const [inputMonth] = months
  if (years.length !== 1 || !/^\d{4}$/.test(year) || year === '0000' ||
      months.length !== 1 || !/^(?:0?[1-9]|1[0-2])$/.test(inputMonth)) {
    return errorResponse(400, 'Invalid year or month')
  }
  const month = inputMonth.padStart(2, '0')
  const cacheKey = new Request(new URL(`/api/holidays?year=${year}&month=${month}`, url.origin))
  const cache = caches.default

  try {
    const cached = await cache.match(cacheKey)
    if (cached) return cached

    const serviceKey = env.KASI_SERVICE_KEY?.trim()
    if (!serviceKey) return errorResponse(503, 'Holiday service unavailable')

    let lookup = pending.get(cacheKey.url)
    if (!lookup) {
      lookup = (async () => {
        const limit = await env.KASI_RATE_LIMITER?.limit({ key: 'holiday-cache-miss' })
        if (limit && !limit.success) return null

        const holidays = await fetchHolidays(year, month, serviceKey)
        await cache.put(cacheKey, holidayResponse(holidays)).catch(() => {})
        return holidays
      })().finally(() => pending.delete(cacheKey.url))
      pending.set(cacheKey.url, lookup)
      ctx.waitUntil(lookup.catch(() => {}))
    }
    const holidays = await lookup
    if (holidays === null) return errorResponse(429, 'Too many holiday requests', { 'Retry-After': '60' })
    return holidayResponse(holidays)
  } catch {
    return errorResponse(502, 'Holiday lookup failed')
  }
}
