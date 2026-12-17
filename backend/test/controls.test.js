import test from 'node:test'
import assert from 'node:assert/strict'
import { parseControls, classify } from '../src/controls.js'

test('custom codes avoid routes, limits and expiry are validated',()=>{
  for(const customCode of ['qr','API','Healthz','assets','a/bb','x'.repeat(33),'a b!','ไทย']) {
    assert.equal(parseControls({customCode}),null)
  }
  for(const maxVisits of [0,-1,1.5,'2',1000001]) assert.equal(parseControls({maxVisits}),null)
  for(const expiresAt of ['2000-01-01T00:00:00.000Z','bad',0]) assert.equal(parseControls({expiresAt}),null)
  assert.equal(parseControls({customCode:'My_sale-23'}).customCode,'My_sale-23')
})

test('only coarse device and browser labels are retained',()=>{
  assert.deepEqual(classify('Mozilla/5.0 (iPhone) AppleWebKit CriOS/100 Mobile Safari'),{device:'mobile',browser:'Chrome'})
  assert.deepEqual(classify('Mozilla/5.0 (iPad) Version/14 Safari/604'),{device:'tablet',browser:'Safari'})
  assert.deepEqual(classify('Mozilla/5.0 (Windows NT 10.0) Chrome/129 Safari/537 Edg/129'),{device:'desktop',browser:'Edge'})
  assert.deepEqual(classify('Googlebot/2.1'),{device:'bot',browser:'Bot'})
  assert.deepEqual(classify('private-string'),{device:'other',browser:'Other'})
})

import { visit, destination } from '../src/links.js'
import { migratedDatabase } from '../test-support/database.js'

test('expiry, shared quota and unavailable analytics preserve the redirect limit', async t=>{
  const base = new URL('https://short.example/')
  assert.equal(destination('https://short.example/qr/winter',base),null)
  const pg = await migratedDatabase(t)
  await pg.exec("INSERT INTO urls(original_url,short_code,max_visits) VALUES ('https://example.org/','winter',2)")
  const db = {
    url:{findUnique:async()=> (await pg.query('SELECT id,max_visits AS "maxVisits",expires_at AS "expiresAt" FROM urls')).rows[0]},
    $queryRaw:async(parts,id)=>(await pg.query(parts.join('$1'),[id])).rows
  }
  const analytics={record:async()=>{throw Object.assign(new Error(),{status:503})}}
  await pg.exec("UPDATE urls SET expires_at=now()-interval '1 minute'")
  assert.equal(await visit(db,'winter',analytics),'expired')
  await pg.exec("UPDATE urls SET expires_at=NULL")
  assert.equal(await visit(db,'winter',analytics,'qr'),'https://example.org/')
  assert.equal(await visit(db,'winter',analytics),'https://example.org/')
  assert.equal(await visit(db,'winter',analytics,'qr'),'exhausted')
  assert.equal((await pg.query('SELECT quota_used FROM urls')).rows[0].quota_used,2)
})
