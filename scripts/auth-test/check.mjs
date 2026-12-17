import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const origin = 'http://127.0.0.1:'+Number(process.env.QURLIO_PORT || 18125)
const inbox = 'http://127.0.0.1:'+Number(process.env.INBOX_PORT || 18126)+'/api/v1/'
const prefix = randomUUID().slice(0,8)
const password = 'Test1!'+randomUUID()
const emailA = prefix+'-a@qurlio.test'
const emailB = prefix+'-b@qurlio.test'
const api = '/api/urls'

function client() {
  const cookies = new Map()
  return async (path,body,status=200,method=body?'POST':'GET')=>{
    const r = await fetch(origin+(path.startsWith('/')?path:'/api/auth/'+path),{
      method,redirect:'manual',headers:{'Content-Type':'application/json',
        Cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify(body)
    })
    for (const header of r.headers.getSetCookie()) {
      assert.match(header,/HttpOnly/i)
      assert.match(header,/SameSite=Lax/i)
      const [name,value] = header.split(';')[0].split('=')
      if (name==='q_session' && value) assert.equal(header.includes('Max-Age='),body?.remember===true)
      if (value) cookies.set(name,value)
      else cookies.delete(name)
    }
    const result = r.headers.get('content-type')?.includes('application/json') ? await r.json() : {}
    assert.equal(r.status,status,path+' '+r.status+' '+(result?.code || ''))
    return result
  }
}

async function mail(email,previous,recovery=false) {
  for (let n=0;n<40;n++) {
    const {messages} = await (await fetch(inbox+'messages?limit=100')).json()
    const item = messages.find(m=>m.To[0].Address===email && m.ID!==previous && (!recovery || m.Subject.toLowerCase().includes('reset')))
    if (item) {
      const {HTML} = await (await fetch(inbox+'message/'+item.ID)).json()
      assert.ok(HTML.includes('10 นาที') && HTML.includes('Qurlio'))
      const token = HTML.match(/>(\d{6})</)?.[1]
      assert.ok(token)
      return {token,id:item.ID}
    }
    await delay(250)
  }
  throw Error('Mailpit delivery timeout')
}

const a=client(), b=client(), guest=client()
assert.equal((await guest('session')).enabled,true)
const guestLink = await guest(api,{originalUrl:'https://example.org/guest'},201)
await a('register',{name:'Alice',email:emailA,password})
const first = await mail(emailA)
assert.equal((await a('login',{email:emailA,password},400)).code,'email_not_confirmed')
assert.equal((await a('session')).user,null)
await a('verify',{email:emailA,type:'signup',token:first.token==='000000'?'000001':'000000'},400)
await b('register',{name:'Bob',email:emailB,password})
const tokenB = (await mail(emailB)).token
const bob = (await b('verify',{email:emailB,type:'signup',token:tokenB})).user
assert.equal(bob.name,'Bob')
await b('verify',{email:emailB,type:'signup',token:tokenB},400)
console.log('Unconfirmed login, wrong code, signup and OTP replay checked')
await delay(61000)
// GoTrue signs a 65-second JWT. The next API read must refresh it inside the 60-second window.
assert.equal((await b('session')).user.id,bob.id)
await a('resend',{email:emailA})
const second=await mail(emailA,first.id)
await a('verify',{email:emailA,type:'signup',token:first.token},400)
const alice = (await a('verify',{email:emailA,type:'signup',token:second.token})).user
assert.notEqual(alice.id,bob.id)
assert.deepEqual((await a('session')).user,alice)
assert.equal((await a('profile',{name:'อลิซ'})).user.name,'อลิซ')
const one=await a(api,{alias:'private-a',originalUrl:'https://example.org/a',userId:bob.id},201)
const two=await b(api,{alias:'private-b',originalUrl:'https://example.org/b'},201)
assert.equal(one.userId,undefined)
for (const link of [one,two,guestLink]) {
  await client()('/'+link.shortCode,undefined,302)
  await client()(api+'/'+link.id+'/qr')
}
await client()('/'+one.shortCode,undefined,302)
for (const [who,mine,other,total] of [[a,one,two,2],[b,two,one,1],[guest,guestLink,one,1]]) {
  const page=await who(api+'?page=1&size=10&sort=most&recent='+other.id)
  assert.deepEqual([page.total,page.linkCount,page.clickCount,page.items[0].id],[1,1,total,mine.id])
  assert.equal((await who(api+'?q='+other.shortCode)).total,0)
  assert.deepEqual((await who(api)).map(link=>link.id),[mine.id])
  if (who===guest) {
    assert.equal(page.qrCount,undefined)
    for (const path of ['/stats','/'+mine.id+'/stats','/'+mine.id+'/times?days=7','/compare?ids='+mine.id+'&days=7']) {
      await guest(api+path,undefined,403)
    }
    await guest(api+'/'+mine.id,{alias:'guest'},403,'PATCH')
    await guest(api+'/'+mine.id+'/settings',{originalUrl:'https://example.org/',maxVisits:null,expiresAt:null},403,'PATCH')
    continue
  }
  assert.equal((await who(api+'/stats')).total,total)
  assert.equal((await who(api+'/'+mine.id+'/stats')).total,total)
  await who(api+'/'+other.id+'/stats',undefined,404)
  await who(api+'/'+other.id,{alias:'wrong'},404,'PATCH')
  await who(api+'/compare?ids='+mine.id+','+other.id+'&days=7',undefined,404)
  await who(api+'/'+other.id+'/times?days=7',undefined,404)
}
await client()('/qr/'+one.shortCode,undefined,302)
const comparison=await a(api+'/compare?ids='+one.id+'&days=7')
for (const mode of ['hourly','daily']) {
  const buckets=comparison.items[0][mode]
  assert.equal(buckets.reduce((n,x)=>n+x.link,0),2)
  assert.equal(buckets.reduce((n,x)=>n+x.qr,0),1)
}
const times=await a(api+'/'+one.id+'/times?days=7&source=qr')
assert.deepEqual(times.items.map(row=>row.source),['qr'])
console.log('Refresh, resend, account A/B, guest, public QR, redirects, aliases, history and analytics isolated')
const special = {originalUrl:'https://example.org/old', customCode:'Winter-test', maxVisits:3}
await guest(api,special,403)
await a(api,{...special,customCode:'assets'},400)
const custom = await a(api,special,201)
await b(api,special,409)
const settings = api+'/'+custom.id+'/settings'
const update = {originalUrl:'https://example.org/new',maxVisits:3,expiresAt:null}
await b(settings,update,404,'PATCH')
await a(settings,{...update,originalUrl:'javascript:alert(1)'},400,'PATCH')
await a(settings,{...update,expiresAt:'2000-01-01T00:00:00.000Z'},400,'PATCH')
await a(settings,update,200,'PATCH')
const open = i=>fetch(origin+(i%2?'/qr/':'/')+custom.shortCode,{redirect:'manual',headers:{'User-Agent':'iPhone Mobile Version/17 Safari/605'}})
const responses = await Promise.all(Array.from({length:10},(_,i)=>open(i)))
assert.equal(responses.filter(r=>r.status===302 && r.headers.get('location')===update.originalUrl).length,3)
assert.equal(responses.filter(r=>r.status===410).length,7)
const metrics = await a(api+'/'+custom.id+'/stats')
assert.equal(metrics.total,3)
assert.deepEqual(metrics.devices,[{name:'mobile',count:3}])
assert.deepEqual(metrics.browsers,[{name:'Safari',count:3}])
await a(settings,{...update,maxVisits:4},200,'PATCH')
assert.equal((await open(0)).status,302)
assert.equal((await open(1)).status,410)
await a(settings,{...update,maxVisits:null,expiresAt:new Date(Date.now()+2200).toISOString()},200,'PATCH')
await delay(2400)
assert.equal((await open(1)).status,410)
console.log('Custom code, ownership, shared atomic quota, expiry, dynamic QR and analytics passed')
await a('logout',{})
assert.equal((await a('session')).user,null)
assert.equal((await a('login',{email:emailA,password,remember:true})).user.name,'อลิซ')
await a('reset',{password},401)
await a('logout',{})
const unknown = await a('forgot',{email:prefix+'-unknown@qurlio.test'})
const known = await a('forgot',{email:emailA})
assert.deepEqual(known,unknown)
const reset = await mail(emailA,second.id,true)
const recovery = await a('verify',{type:'recovery',email:emailA,token:reset.token})
assert.ok(recovery.recovery)
assert.equal((await a('session')).user,null)
assert.equal((await a(api)).length,0)
const next='A1!'+randomUUID()
await a('reset',{password:next})
await a('reset',{password:next},401)
await a('login',{email:emailA,password},400)
await a('login',{email:emailA,password:next})
await a('password',{current:next,password})
assert.equal((await a('session')).user,null)
await a('login',{email:emailA,password})
console.log('Login, logout, generic recovery, single-use reset and password change checked')
