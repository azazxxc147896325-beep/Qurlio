import test from 'node:test'
import assert from 'node:assert/strict'
import { renderConfig } from '../scripts/render-config.js'
import { migratedDatabase } from '../test-support/database.js'

const env = {
  DIRECT_URL: 'postgresql://postgres.demo:fake%40demo@demo.pooler.supabase.com:5432/postgres?schema=public&pgbouncer=true',
  RENDER_EXTERNAL_URL: 'https://demo.onrender.com',
  PORT: '10000'
}

test('Render isolates demo connections and uses the assigned HTTPS origin', () => {
  const config = renderConfig(env)
  assert.equal(config.PUBLIC_BASE_URL, env.RENDER_EXTERNAL_URL)
  assert.equal(config.DATABASE_URL, config.DIRECT_URL)
  const db = new URL(config.DATABASE_URL)
  assert.equal(db.searchParams.get('schema'), 'qurlio_demo')
  assert.equal(db.searchParams.has('pgbouncer'), false)
  assert.equal(db.searchParams.get('sslmode'), 'require')
  assert.equal(db.password, 'fake%40demo')
  assert.equal(renderConfig({...env, PORT:'3001'}).ANALYTICS_URL, 'http://127.0.0.1:3002')
  assert.throws(() => renderConfig({...env, DIRECT_URL:env.DIRECT_URL.replace('5432','6543')}))
  assert.throws(() => renderConfig({...env, RENDER_EXTERNAL_URL:undefined}))
})

test('project SQL migrations in demo schema keep public history separate', async t => {
  const db = await migratedDatabase(t, '202612160003_link_alias')
  await db.exec("INSERT INTO urls(original_url, short_code) VALUES ('https://example.org', 'old'); CREATE SCHEMA qurlio_demo")
  const { readFile } = await import('node:fs/promises')
  const aliasSql = await readFile(new URL('../prisma/migrations/202612160003_link_alias/migration.sql', import.meta.url), 'utf8')
  await db.exec(aliasSql)
  assert.deepEqual((await db.query('SELECT alias,short_code FROM urls')).rows,[{alias:null,short_code:'old'}])
  await db.exec('SET search_path TO qurlio_demo')
  const { applyMigrations } = await import('../test-support/database.js')
  await applyMigrations(db)
  assert.equal((await db.query('SELECT * FROM urls')).rows.length, 0)
  assert.equal((await db.query('SELECT * FROM public.urls')).rows.length, 1)
  assert.equal((await db.query('SELECT * FROM click_events')).rows.length, 0)
})
