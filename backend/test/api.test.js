import assert from 'node:assert/strict'
import { createServer, request } from 'node:http'
import { duplexPair } from 'node:stream'
import QRCode from 'qrcode'
import { buffer, text } from 'node:stream/consumers'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { migratedDatabase } from '../test-support/database.js'

function send(server, path, body) {
  const [client, socket] = duplexPair()
  server.emit('connection', socket)
  return new Promise((resolve, reject) => {
    const req = request({
      path, method: body ? 'POST' : 'GET',
      createConnection: () => client,
      headers: { 'Content-Type': 'application/json', Connection: 'close' }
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

test('HTTP link lifecycle, QR input and Bangkok daily counts', { timeout: 15000 }, async t => {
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
      findMany: async () => rows(`SELECT ${fields},
        json_build_object('clicks', (SELECT count(*) FROM click_events WHERE url_id = urls.id)) AS "_count"
        FROM urls`)
    },
    clickEvent: { create: ({ data }) => rows('INSERT INTO click_events(url_id) VALUES ($1)', data.urlId) },
    $queryRaw: (parts, ...args) => rows(parts.reduce((sql, part, i) => sql + '$' + i + part), ...args)
  }
  const server = createServer(createApp({
    db, baseUrl: 'https://short.example', renderQR: url => QRCode.toBuffer(url)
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
})
