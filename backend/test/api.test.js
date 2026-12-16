import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer, request } from 'node:http'
import { duplexPair } from 'node:stream'
import QRCode from 'qrcode'
import { buffer, text } from 'node:stream/consumers'
import test from 'node:test'
import { createAnalyticsApp } from '../src/analytics/app.js'
import { analyticsClient } from '../src/analytics/client.js'
import { createApp } from '../src/app.js'
import { migratedDatabase } from '../test-support/database.js'

function send(server, path, body, headers = {}, ip = "127.0.0.1") {
  const [client, socket] = duplexPair()
  socket.remoteAddress = ip
  server.emit('connection', socket)
  return new Promise((resolve, reject) => {
    const req = request({
      path, method: body ? 'POST' : 'GET',
      createConnection: () => client,
      headers: { 'Content-Type': 'application/json', Connection: 'close', ...headers }
    }, res => {
      const read = res.headers['content-type'] === 'image/png' ? buffer : text
      read(res).then(data => resolve({
        status: res.statusCode, headers: res.headers, data
      }), reject)
    })
    req.on('error', reject)
    req.end(JSON.stringify(body))
  })
}

async function serviceRequest(server, url, options) {
  const response = await send(server, url.pathname, options.body && JSON.parse(options.body), options.headers)
  return new Response(response.status === 204 ? null : response.data, {status:response.status})
}

async function checkLifecycle(t, mode) {
  const pg = await migratedDatabase(t)
  const rows = async (sql, ...params) => (await pg.query(sql, params)).rows
  const fields = 'id, original_url AS "originalUrl", short_code AS "shortCode"'
  const db = {
    url: {
      create: async ({ data }) => (await rows(
        'INSERT INTO urls(original_url,short_code) VALUES ($1,$2) RETURNING ' + fields,
        data.originalUrl, data.shortCode))[0],
      findUnique: async ({ where }) => (await rows(
        'SELECT ' + fields + ' FROM urls WHERE ' + (where.id ? 'id' : 'short_code') + '=$1',
        where.id ?? where.shortCode))[0],
      findMany: async () => rows('SELECT ' + fields + ' FROM urls')
    },
    clickEvent: {
      create: ({ data }) => rows('INSERT INTO click_events(url_id) VALUES ($1)', data.urlId),
      groupBy: () => rows(`SELECT url_id AS "urlId", json_build_object('_all', count(*)) AS "_count"
        FROM click_events GROUP BY url_id`)
    },
    $queryRaw: (parts, ...args) => rows(parts.reduce((sql, part, i) => sql + '$' + i + part), ...args)
  }
  const token = 'test-only'
  const service = createServer(createAnalyticsApp({ db, token }))
  const analytics = mode === 'split'
    ? analyticsClient('http://analytics-service:3001', token, serviceRequest.bind(null, service))
    : undefined
  const server = createServer(createApp({
    db, analytics, baseUrl: 'https://short.example', renderQR: url => QRCode.toBuffer(url)
  }))
  const api = '/api/urls'
  assert.equal((await send(server, api, { originalUrl: 'invalid' })).status, 400)
  assert.equal((await send(server, '/missing')).status, 404)
  const originalUrl = 'https://example.org/hello?q=1'
  const created = await send(server, api, { originalUrl })
  assert.equal(created.status, 201)
  const { id, shortUrl, shortCode } = JSON.parse(created.data)
  assert.equal(shortUrl, 'https://short.example/' + shortCode)
  const qr = await send(server, api + '/' + id + '/qr')
  assert.deepEqual(qr.data, await QRCode.toBuffer(shortUrl))
  assert.equal(qr.headers['content-type'], 'image/png')
  const history = async () => JSON.parse((await send(server, api)).data)[0]
  assert.deepEqual(await history(), { id, originalUrl, shortCode, shortUrl, clicks: 0 })
  for (let i = 0; i < 2; i++) {
    const redirect = await send(server, '/' + shortCode)
    assert.equal(redirect.status, 302)
    assert.equal(redirect.headers.location, originalUrl)
  }
  assert.equal((await history()).clicks, 2)
  const second = await send(server, api, { originalUrl })
  await send(server, '/' + JSON.parse(second.data).shortCode)
  await rows("UPDATE click_events SET clicked_at='2026-12-16 17:00:00+00'")
  const combined = await send(server, api + '/stats')
  assert.deepEqual(JSON.parse(combined.data), { total: 3, daily: [{ day: '2026-12-17', clicks: 3 }] })
  const stats = await send(server, api + '/' + id + '/stats')
  assert.deepEqual(JSON.parse(stats.data), { total: 2, daily: [{ day: '2026-12-17', clicks: 2 }] })
}

for (const mode of ['standalone', 'split']) {
  test(mode + ' HTTP lifecycle, QR and Bangkok statistics', { timeout: 15000 }, t => checkLifecycle(t, mode))
}

test('analytics rejects unauthenticated requests and malformed events', async () => {
  const server = createServer(createAnalyticsApp({db: {}, token: 'test-only'}))
  assert.equal((await send(server, '/counts')).status, 401)
  assert.equal((await send(server, '/events', {urlId: 'invalid'}, {Authorization:'Bearer test-only'})).status, 400)
  assert.throws(() => createAnalyticsApp({ db: {} }), /token/)
})

test('unavailable analytics does not block redirects or invent zero totals', async () => {
  const link = { id:'sample', originalUrl:'https://example.org/', shortCode:'abcdefgh' }
  const db = { url: { findUnique: () => link, findMany: () => [link] } }
  const analytics = analyticsClient('http://analytics-service:3001', 'test', async () => {
    throw new Error('Unavailable')
  })
  const server = createServer(createApp({ db, analytics, baseUrl:'https://short.example' }))
  const redirect = await send(server, '/abcdefgh')
  assert.equal(redirect.status, 302)
  assert.equal(redirect.headers.location, link.originalUrl)
  assert.equal((await send(server, '/api/urls')).status, 503)
  assert.equal((await send(server, '/api/urls/stats')).status, 503)
})

test('creation limit applies before writes and resets independently of other visitors', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  let writes = 0
  const db = { url: { create: ({ data }) => ({ ...data, id: ++writes }) } }
  const server = createServer(createApp({ db, baseUrl: 'https://short.example' }))
  const body = { originalUrl: 'https://example.org/?contact=a@b.test' }
  for (let i = 0; i < 10; i++) {
    assert.equal((await send(server, '/api/urls', body)).status, 201)
  }
  const blocked = await send(server, '/api/urls', body, { 'X-Forwarded-For': '192.0.2.3' })
  assert.equal(blocked.status, 429)
  assert.equal(blocked.headers['retry-after'], '60')
  assert.equal(writes, 10)
  assert.equal((await send(server, '/api/urls', body, {}, '192.0.2.7')).status, 201)
  t.mock.timers.tick(60_000)
  assert.equal((await send(server, '/api/urls', body)).status, 201)
})

test('headers cover static files and API, invalid requests do not access storage', async () => {
  const staticDir = new URL('../../frontend/public/', import.meta.url)
  const server = createServer(createApp({ baseUrl: 'https://short.example', staticDir: fileURLToPath(staticDir) }))
  const icon = await send(server, '/qurlio.svg')
  assert.equal(icon.status, 200)
  assert.match(icon.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.equal(icon.headers['x-powered-by'], undefined)
  assert.equal(icon.headers['x-content-type-options'], 'nosniff')
  const api = '/api/urls'
  const rejected = await send(server, api, { originalUrl: 'https://user:pass@example.org' })
  assert.equal(rejected.status, 400)
  assert.equal(rejected.headers['cache-control'], 'no-store')
  assert.equal(rejected.headers['referrer-policy'], 'no-referrer')
  assert.equal((await send(server, api, {}, {'Content-Type':'text/plain'})).status, 415)
  assert.equal((await send(server, api, {originalUrl:'a'.repeat(17000)})).status, 413)
  assert.equal((await send(server, api, {}, {'Sec-Fetch-Site':'cross-site'})).status, 403)
  assert.equal((await send(server, '/bad-code-long')).status, 404)
  assert.throws(() => createApp({baseUrl:'javascript:invalid'}), /PUBLIC_BASE_URL/)
})

test('reads and redirects use separate budgets and stop before database access', async () => {
  let reads = 0
  let redirects = 0
  const db = { url: {
    findMany: () => { reads++; return [] },
    findUnique: () => { redirects++; return null }
  } }
  const server = createServer(createApp({ db, baseUrl: 'https://short.example' }))
  for (let i = 0; i < 120; i++) assert.equal((await send(server, '/api/urls')).status, 200)
  assert.equal((await send(server, '/api/urls')).status, 429)
  assert.equal(reads, 120)
  for (let i = 0; i < 240; i++) assert.equal((await send(server, '/abcdefgh')).status, 404)
  assert.equal((await send(server, '/abcdefgh')).status, 429)
  assert.equal(redirects, 240)
})
