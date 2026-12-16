import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('PostgreSQL migrations preserve link and click constraints', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  const dir = new URL('../prisma/migrations/', import.meta.url)
  for (const name of (await readdir(dir)).sort().filter(name => /^\d/.test(name))) {
    await db.exec(await readFile(new URL(name + '/migration.sql', dir), 'utf8'))
  }
  const insert = "INSERT INTO urls(original_url, short_code) VALUES ('https://example.org', 'abc') RETURNING id"
  const { rows: [link] } = await db.query(insert)
  assert.ok(link.id)
  await assert.rejects(db.query(insert), { code: '23505' })
  await assert.rejects(db.query('INSERT INTO click_events(url_id) VALUES (gen_random_uuid())'), { code: '23503' })

  const counts = async () => (await db.query(`
    SELECT count(c.id)::int AS clicks FROM urls u
    LEFT JOIN click_events c ON c.url_id = u.id GROUP BY u.id
  `)).rows
  assert.deepEqual(await counts(), [{ clicks: 0 }])
  await db.query('INSERT INTO click_events(url_id) VALUES ($1), ($1)', [link.id])
  assert.deepEqual(await counts(), [{ clicks: 2 }])
  await assert.rejects(db.query('DELETE FROM urls WHERE id = $1', [link.id]), { code: '23503' })
})
