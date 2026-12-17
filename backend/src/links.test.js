import test from 'node:test'
import assert from 'node:assert/strict'
import { createLink, visit } from './links.js'

test('reject invalid destinations before writing', async () => {
  for (const input of [null, 'javascript:alert(1)', 'https://', 'https://user:pass@example.org']) {
    assert.equal(await createLink({}, input), null)
  }
})

test('retry a duplicate code and preserve the destination', async () => {
  let attempts = 0
  const db = { url: { async create({ data }) {
    if (++attempts === 1) throw Object.assign(new Error(), { code: 'P2002' })
    return data
  } } }
  const link = await createLink(db, 'https://example.org/a?q=1#b')
  assert.equal(attempts, 2)
  assert.match(link.shortCode, /^[\w-]{8}$/)
  assert.equal(link.originalUrl, 'https://example.org/a?q=1#b')
})

test('unknown code does not record a click', async () => {
  assert.equal(await visit({ url: { findUnique: () => null } }, 'missing'), null)
})

test('one click per visit', async () => {
  const clicks = []
  const db = {
    url: { findUnique: () => ({ id: 'a', originalUrl: 'https://example.org/' }) },
    clickEvent: { create: ({ data }) => clicks.push(data) }
  }
  assert.equal(await visit(db, 'code'), 'https://example.org/')
  assert.deepEqual(clicks, [{ urlId: 'a', source: 'link' }])
})

test('reject malformed and oversize destinations', async () => {
  for (const input of ['https:///example.org', 'https://example.org/\n', 'https://example.org\\path', 'https://example.org/' + 'x'.repeat(4096), 'https://example.org/' + 'ก'.repeat(500)]) {
    assert.equal(await createLink({}, input), null)
  }
})
