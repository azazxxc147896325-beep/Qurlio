import { test } from 'node:test'
import assert from 'node:assert/strict'
import { migratedDatabase } from '../test-support/database.js'

test('PostgreSQL migrations preserve link and click constraints', async t => {
  const db = await migratedDatabase(t)
  const policies = await db.query("SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('urls', 'click_events')")
  assert.equal(policies.rows.length, 2)
  assert.ok(policies.rows.every(row => row.rowsecurity))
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

test('Compose roles can access only their own table after repeated setup', async t => {
  const db = await migratedDatabase(t)
  const { readFile } = await import('node:fs/promises')
  const sql = await readFile(new URL('../scripts/compose-roles.sql', import.meta.url), 'utf8')
  await db.exec(sql)
  await db.exec(sql)
  await db.exec('SET ROLE url_app')
  const { rows: [link] } = await db.query("INSERT INTO urls(original_url, short_code) VALUES ('https://example.org', 'abc') RETURNING id")
  await db.query("UPDATE urls SET alias='Demo' WHERE id=$1", [link.id])
  await assert.rejects(db.query("UPDATE urls SET short_code='other'"), {code:'42501'})
  await assert.rejects(db.query('SELECT * FROM click_events'), {code:'42501'})
  await db.exec('RESET ROLE; SET ROLE analytics_app')
  await db.query('INSERT INTO click_events(url_id) VALUES ($1)', [link.id])
  assert.equal((await db.query('SELECT * FROM click_events')).rows.length, 1)
  await assert.rejects(db.query('SELECT * FROM urls'), {code:'42501'})
})

test('old events remain unknown after source migration',async t=>{
  const db=await migratedDatabase(t,'202612170005_click_source')
  await db.exec("INSERT INTO urls(original_url,short_code) VALUES ('https://example.org','previous'); INSERT INTO click_events(url_id) SELECT id FROM urls")
  const {applyMigrations}=await import('../test-support/database.js')
  await applyMigrations(db,undefined,'202612170005_click_source')
  assert.equal((await db.query('SELECT source FROM click_events')).rows[0].source,'unknown')
  await assert.rejects(db.exec("UPDATE click_events SET source='other'"),{code:'23514'})
})
