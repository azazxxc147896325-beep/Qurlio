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

const cookies = new WeakMap()
function send(server, path, body, headers = {}, ip = "127.0.0.1", method = body ? 'POST' : 'GET') {
  const [client, socket] = duplexPair()
  socket.remoteAddress = ip
  server.emit('connection', socket)
  return new Promise((resolve, reject) => {
    const req = request({
      path, method,
      createConnection: () => client,
      headers: { 'Content-Type': 'application/json', Connection: 'close', Cookie:cookies.get(server) || '', ...headers }
    }, res => {
      if (!headers.Cookie && res.headers['set-cookie']) cookies.set(server,res.headers['set-cookie'].at(-1).split(';')[0])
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

async function signIn(server, email='member@qurlio.test') {
  const result = await send(server,'/api/auth/login',{email,password:crypto.randomUUID()},{Cookie:'fresh=1'})
  assert.equal(result.status,200)
  return result.headers['set-cookie'].at(-1).split(';')[0]
}

async function fixture(t, mode, member=true) {
  const pg = await migratedDatabase(t)
  const rows = async (sql, ...params) => (await pg.query(sql, params)).rows
  const fields = 'id, alias, created_at AS "createdAt", original_url AS "originalUrl", short_code AS "shortCode"'
  const sessions = new Map(), identities = new Map()
  const provider = {
    call: async (path, body) => {
      if (path==='/settings') return {mailer_autoconfirm:false}
      assert.equal(path,'/token?grant_type=password')
      const id=crypto.randomUUID()
      identities.set(id,body.email)
      return {user:{id,email:body.email,email_confirmed_at:new Date()},access_token:id,refresh_token:'fixture'}
    },
    verify: async sub=>({sub,email:identities.get(sub),exp:Date.now()/1000+600})
  }
  const db = {
    authSession:{
      create:({data})=>sessions.set(data.id,data),
      findUnique:({where})=>sessions.get(where.id),
      deleteMany:({where})=>sessions.delete(where.id)
    },
    url: {
      create: async ({ data }) => (await rows(
        'INSERT INTO urls(original_url,short_code,alias,user_id,guest_id) VALUES ($1,$2,$3,$4,$5) RETURNING ' + fields,
        data.originalUrl, data.shortCode, data.alias,data.userId ?? null,data.guestId ?? null))[0],
      update: async ({ where, data }) => rows('UPDATE urls SET alias=$1 WHERE id=$2', data.alias, where.id),
      findUnique: async ({ where }) => (await rows(
        'SELECT ' + fields + ' FROM urls WHERE ' + (where.id ? 'id' : 'short_code') + '=$1' +
          (where.guestId ? ' AND guest_id=$2' : where.userId ? ' AND user_id=$2' : ''),
        where.id ?? where.shortCode,...(where.guestId || where.userId ? [where.guestId ?? where.userId] : [])))[0],
      findMany: async ({where}) => rows('SELECT ' + fields + ' FROM urls WHERE '+(where.guestId?'guest_id':'user_id')+'=$1',where.guestId ?? where.userId)
    },
    clickEvent: {
      create: ({ data }) => rows('INSERT INTO click_events(url_id,source,device,browser) VALUES ($1,$2,$3,$4)', data.urlId, data.source,data.device,data.browser),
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
    db, provider, analytics, baseUrl: 'https://short.example', renderQR: url => QRCode.toBuffer(url)
  }))
  if (member) cookies.set(server,await signIn(server))
  return {server,rows}
}

async function checkLifecycle(t, mode) {
  const {server,rows} = await fixture(t, mode)
  const api = '/api/urls'
  assert.equal((await send(server, api, { originalUrl: 'invalid' })).status, 400)
  assert.equal((await send(server, '/missing')).status, 404)
  const originalUrl = 'https://example.org/hello?q=1'
  const created = await send(server, api, { originalUrl })
  assert.equal(created.status, 201)
  const { id, shortUrl, shortCode } = JSON.parse(created.data)
  assert.equal(shortUrl, 'https://short.example/' + shortCode)
  const qr = await send(server, api + '/' + id + '/qr')
  assert.deepEqual(qr.data, await QRCode.toBuffer('https://short.example/qr/'+shortCode))
  assert.equal(qr.headers['content-type'], 'image/png')
  const history = async () => JSON.parse((await send(server, api)).data)[0]
  assert.deepEqual(await history(), JSON.parse(created.data))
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
  const clients = count=>({devices:[{name:'other',count}],browsers:[{name:'Other',count}]})
  assert.deepEqual(JSON.parse(combined.data), { ...clients(3),total: 3, daily: [{ day: '2026-12-17', clicks: 3 }] })
  const stats = await send(server, api + '/' + id + '/stats')
  assert.deepEqual(JSON.parse(stats.data), { ...clients(2),total: 2, daily: [{ day: '2026-12-17', clicks: 2 }] })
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

test('internal analytics refuses guest reports even with valid service authentication', async () => {
  const server = createServer(createAnalyticsApp({db:{},token:'test-only'}))
  const headers = {Authorization:'Bearer test-only','X-Qurlio-Owner':'guest:'+crypto.randomUUID()}
  for (const path of ['/stats','/stats/'+crypto.randomUUID(),'/compare','/times']) {
    assert.equal((await send(server,path,path.startsWith('/stats')?undefined:{},headers)).status,403)
  }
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
  assert.equal((await send(server, '/api/urls/stats')).status, 403)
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
  assert.equal(icon.headers['content-security-policy'].split('; ').find(rule => rule.startsWith('img-src')),
    "img-src 'self' data: https://icons.bitwarden.net/")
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
  assert.equal((await send(server, '/'+'a'.repeat(33))).status, 404)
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

test('1,000 URLs: server search, sorting, paging, recents and alias edits across services', {timeout:30000}, async t => {
  const {server,rows} = await fixture(t,'split')
  await send(server,'/api/urls',{originalUrl:'https://example.org'})
  const [{user_id}] = await rows('DELETE FROM urls RETURNING user_id')
  await rows(`INSERT INTO urls(original_url, short_code, created_at, alias,user_id)
    SELECT 'https://domain'||n||'.example.org/item/'||n, 'code'||lpad(n::text,4,'0'),
      '2026-01-01'::timestamptz + n * interval '1 minute',
      CASE WHEN n=1 THEN 'ทดสอบ 100%_A' WHEN n<=60 THEN 'Campaign' END,$1
    FROM generate_series(1,1000) n`,user_id)
  await rows(`INSERT INTO click_events(url_id)
    SELECT id FROM urls CROSS JOIN generate_series(1,5) n
    WHERE short_code='code0001' OR (short_code='code0500' AND n=1)`)
  const path = '/api/urls'
  const get = async params => {
    const response = await send(server,path+'?'+new URLSearchParams(params))
    assert.equal(response.status,200)
    return JSON.parse(response.data)
  }
  const first = await get({page:1})
  assert.equal(first.total,1000)
  assert.equal(first.items.length,10)
  assert.equal(first.items[0].shortCode,'code1000')
  const last = await get({size:50,page:20})
  assert.equal(last.items.length,50)
  const earliest = last.items.at(-1)
  assert.equal(earliest.shortCode,'code0001')
  for (const q of ['100%_a','ทดสอบ','CODE0001',earliest.shortUrl,'DOMAIN1.example','https://domain1.example.org/item/1']) {
    const result = await get({q})
    assert.equal(result.total,1)
    assert.equal(result.items[0].id,earliest.id)
    assert.equal(result.clickCount,6)
    assert.equal(result.linkCount,1000)
  }
  assert.equal((await get({sort:'oldest'})).items[0].id,earliest.id)
  assert.equal((await get({sort:'most'})).items[0].clicks,5)
  assert.equal((await get({sort:'least'})).items[0].clicks,0)
  const result = await get({q:'campaign',sort:'oldest',page:2,size:25})
  assert.equal(result.total,59)
  assert.equal(result.items.length,25)
  assert.equal(result.items[0].shortCode,'code0027')
  const recent = [earliest,...last.items.slice(0,4)].map(x=>x.id)
  assert.deepEqual((await get({recent:recent.join(',').toUpperCase()})).items.slice(0,5).map(x=>x.id),recent)
  assert.equal((await get({q:'no such URL'})).total,0)
  assert.equal((await get({page:101})).total,1000)
  for (const bad of ['page=0','size=100','sort=bad','q=x&q=y', 'recent='+'-'.repeat(36), 'recent='+recent[0]+','+recent[0].toUpperCase()]) {
    assert.equal((await send(server,path+'?'+bad)).status,400)
  }
  const rename = body => send(server,path+'/'+earliest.id,body,{},'127.0.0.1','PATCH')
  for (const alias of [undefined, 12, 'x'.repeat(81)]) assert.equal((await rename({alias})).status,400)
  assert.equal((await rename({alias:'  ใหม่  ',shortCode:'tamper',originalUrl:'https://invalid.example'})).status,200)
  assert.deepEqual((await get({q:'ใหม่'})).items[0],{...earliest,alias:'ใหม่'})
  assert.equal((await rename({alias:'  '})).status,200)
  assert.equal((await get({q:'code0001'})).items[0].alias,null)
  const created = await send(server,path,{originalUrl:'https://example.org/ทดสอบ',alias:'  Test Link '})
  assert.equal(created.status,201)
  assert.equal(JSON.parse(created.data).alias,'Test Link')
  assert.equal((await get({q:'ทดสอบ'})).total,1)
})

test('guest sessions isolate links, scoped metrics and edits while redirects and QR stay public', async t => {
  const {server,rows} = await fixture(t,'split',false)
  const path = '/api/urls'
  const originalUrl = 'https://example.org/'
  const created = await send(server,path,{originalUrl,userId:crypto.randomUUID()})
  const link = JSON.parse(created.data)
  assert.equal(link.userId,undefined)
  assert.equal(link.guestId,undefined)
  await rows("INSERT INTO urls(original_url, short_code) VALUES ('https://example.org','oldlink1')")
  await send(server,'/oldlink1')
  await send(server,'/'+link.shortCode)
  const other = {Cookie:'q_guest=invalid'}
  assert.deepEqual(JSON.parse((await send(server,path,undefined,other)).data),[])
  assert.equal((await send(server,path+'/'+link.id+'/stats',undefined,other)).status,403)
  assert.equal((await send(server,path+'/'+link.id,{alias:'other'},other,undefined,'PATCH')).status,403)
  assert.equal((await send(server,path+'/'+link.id+'/qr',undefined,other)).status,200)
  const cookie = created.headers['set-cookie'][0].split(';')[0]
  const page = JSON.parse((await send(server,path+'?size=10',undefined,{Cookie:cookie})).data)
  assert.deepEqual([page.total,page.linkCount,page.clickCount],[1,1,1])
  assert.equal(page.qrCount,undefined)
  const own = path+'/'+link.id
  for (const route of [path+'/stats',own+'/stats',own+'/times?days=7',path+'/compare?ids='+link.id+'&days=7']) {
    assert.equal((await send(server,route,undefined,{Cookie:cookie})).status,403)
  }
  for (const route of [own,own+'/settings']) {
    assert.equal((await send(server,route,{alias:'private'},{Cookie:cookie},undefined,'PATCH')).status,403)
  }
  for (const option of [{alias:'private'},{customCode:'guest'},{maxVisits:1},{expiresAt:'2099-01-01T00:00:00.000Z'}]) {
    assert.equal((await send(server,path,{originalUrl,...option},{Cookie:cookie})).status,403)
  }
  assert.equal((await send(server,path+'/stats',undefined,{Cookie:cookie,'X-Qurlio-Account':crypto.randomUUID()})).status,401)
})

for (const mode of ['standalone','split']) {
  test(mode+' comparison separates QR, links and legacy events and enforces scope', async t=>{
    const {server,rows}=await fixture(t,mode)
    const api='/api/urls'
    const links=[]
    for (let i=0;i<6;i++) links.push(JSON.parse((await send(server,api,{originalUrl:'https://example.org/'+i})).data))
    const ids=links.map(x=>x.id)
    const url=(list,days=7)=>api+'/compare?days='+days+'&ids='+list.join(',')
    const path=api+'/'+ids[0]+'/times?days=7'
    for (const bad of [url(ids),url([]),url(['oops']),url([ids[0],ids[0]]),url([ids[0]],8),path+'&source=unknown',path+'&source=fake',path+'&before=invalid']) {
      assert.equal((await send(server,bad)).status,400)
    }
    const other={Cookie:await signIn(server,'other@qurlio.test')}
    for (const route of [url(ids.slice(0,2)),path]) assert.equal((await send(server,route,undefined,other)).status,404)
    const code=links[0].shortCode
    assert.equal((await send(server,'/'+code+'?source=qr')).status,302)
    assert.equal((await send(server,'/qr/'+code)).headers.location,links[0].originalUrl)
    await rows("INSERT INTO click_events(url_id,clicked_at) VALUES ($1,now()-interval '8 days'),($1,now())",ids[0])
    await rows('INSERT INTO click_events(url_id) VALUES ($1)',ids[1])
    const summary=async headers=>JSON.parse((await send(server,api+'?q=missing',undefined,headers)).data)
    const page=await summary()
    assert.deepEqual([page.total,page.clickCount,page.qrCount],[0,5,1])
    assert.equal((await summary(other)).qrCount,0)
    const result=await send(server,url(ids.slice(0,5)))
    assert.equal(result.status,200)
    const {items}=JSON.parse(result.data)
    assert.deepEqual(items.map(x=>x.id),ids.slice(0,5))
    assert.deepEqual(items[1].hourly,[])
    assert.deepEqual(items[1].daily,[])
    assert.equal(JSON.parse((await send(server,path)).data).items.length,2)
    for (const key of ['hourly','daily']) {
      for (const source of ['qr','link']) assert.equal(items[0][key].reduce((n,v)=>n+v[source],0),1)
    }
    assert.equal(JSON.parse((await send(server,path+'&source=qr')).data).items.length,1)
    await rows("INSERT INTO click_events(url_id,clicked_at,source) SELECT $1,now()-interval '1 minute','link' FROM generate_series(1,23)",ids[0])
    const first=JSON.parse((await send(server,path)).data)
    assert.equal(first.items.length,20)
    const second=JSON.parse((await send(server,path+'&before='+first.next)).data)
    assert.equal(second.items.length,5)
    assert.equal(second.next,null)
    await rows("UPDATE click_events SET clicked_at=(date_trunc('day',now() AT TIME ZONE 'Asia/Bangkok') AT TIME ZONE 'Asia/Bangkok') - interval '1 second'")
    const prior=JSON.parse((await send(server,url([ids[0]]))).data).items[0]
    assert.equal(prior.daily[0].index,5)
    assert.equal(prior.hourly[0].index,23)
  })
}
