import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { supabase } from '../src/supabase.js'
import { sessions } from '../src/sessions.js'
import { createApp } from '../src/app.js'
import { readFile } from 'node:fs/promises'
import { migratedDatabase } from '../test-support/database.js'

async function local(t, handler) {
  const http = createServer(handler)
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
  t.after(()=>http.close())
  return 'http://127.0.0.1:'+http.address().port
}

for (const alg of ['ES256','RS256']) test(alg+' verifies signature, issuer, audience, expiry and identity against local JWKS',async t=>{
  const keys = await generateKeyPair(alg)
  const other = await generateKeyPair(alg)
  const jwk = {...await exportJWK(keys.publicKey),kid:'demo',alg}
  const base = await local(t,(req,res)=>{
    assert.equal(req.url,'/auth/v1/.well-known/jwks.json')
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({keys:[jwk]}))
  })
  const provider = supabase({SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:'test',SUPABASE_JWT_ALG:alg})
  const claims = {sub:randomUUID(),session_id:randomUUID(),role:'authenticated',aud:'authenticated',
    iss:base+'/auth/v1',exp:Math.floor(Date.now()/1000)+120}
  const token = (changes={},key=keys.privateKey)=>new SignJWT({...claims,...changes}).setProtectedHeader({kid:'demo',alg}).sign(key)
  assert.equal((await provider.verify(await token())).sub,claims.sub)
  for (const changes of [{sub:'bad'},{iss:'https://other.example'},{aud:'other'},{exp:1},{exp:undefined},
    {role:'anon'},{is_anonymous:true},{session_id:undefined}]) {
    await assert.rejects(provider.verify(await token(changes)),{status:401})
  }
  await assert.rejects(provider.verify(await token({},other.privateKey)),{status:401})
})

test('session is opaque, sealed at rest, refreshes once across concurrent reads and revokes on logout',async()=>{
  let row,refreshes=0,cookie
  const user = {id:randomUUID(),email:'alice@example.org',email_confirmed_at:new Date()}
  const data = {user,access_token:'test-access',refresh_token:'test-refresh'}
  const db = {authSession:{
    create:async ({data})=>{row=data},
    deleteMany:async ({where})=>{if (where.id===row?.id) row=null},
    findUnique:async()=>row,
    updateMany:async ({data})=>{row={...row,...data};return {count:1}}
  }}
  const provider = {
    verify:async access=>({sub:user.id,email:user.email,exp:Date.now()/1000+(access==='test-access'?30:3600)}),
    call:async path=>{assert.equal(path,'/token?grant_type=refresh_token');refreshes++;return {...data,access_token:'second'}}
  }
  const req={get:()=>cookie}
  const res={cookie:(name,value,options)=>{
    assert.equal(options.secure,true)
    assert.equal(options.httpOnly,true)
    assert.ok(options.maxAge>0)
    cookie=name+'='+value
  },clearCookie:()=>{}}
  const session=sessions(db,provider,true)
  await session.issue(req,res,data,true)
  assert.ok(!JSON.stringify(row).includes('test-refresh'))
  assert.ok(!cookie.includes('test-access'))
  await Promise.all([session.current(req,res),session.current(req,res)])
  assert.equal(refreshes,1)
  assert.equal((await session.current(req,res)).access,'second')
  await session.remove(req,res)
  await assert.rejects(session.current(req,res),{status:401})
  await assert.rejects(session.issue(req,res,{...data,user:{...user,email_confirmed_at:null}},true),{code:'email_not_confirmed'})
})

test('auth endpoints limit attempts, reject cross-site requests and never echo provider details',async t=>{
  const provider = {call:async path=>{
    if (path==='/settings') return {mailer_autoconfirm:false}
    throw Object.assign(Error('sensitive'),{status:400,code:'rejected'})
  }}
  const base = await local(t,createApp({provider,baseUrl:'https://short.example'}))
  const post = (action,headers={})=>fetch(base+'/api/auth/'+action,{
    method:'POST',headers:{'Content-Type':'application/json',...headers},
    body:JSON.stringify({name:'Test',email:'qa@example.org',password:'Example123'})
  })
  assert.equal((await post('login',{Origin:'https://other.example'})).status,403)
  for(const [action,limit] of [['login',10],['register',5],['resend',5]]) {
    for(let i=0;i<limit;i++){
      const r=await post(action)
      assert.equal(r.status,400)
      assert.ok(!(await r.text()).includes('sensitive'))
    }
    assert.equal((await post(action)).status,429)
  }
})

test('ownership migration preserves unassigned links and events, rejects double ownership',async t=>{
  const name='202612160004_ownership'
  const db=await migratedDatabase(t,name)
  await db.exec("INSERT INTO urls(original_url,short_code) VALUES('https://example.org','existing'); INSERT INTO click_events(url_id) SELECT id FROM urls")
  await db.exec(await readFile(new URL('../prisma/migrations/'+name+'/migration.sql', import.meta.url),'utf8'))
  assert.deepEqual((await db.query('SELECT user_id,guest_id FROM urls JOIN click_events ON urls.id=url_id')).rows,[{user_id:null,guest_id:null}])
  await assert.rejects(db.exec('UPDATE urls SET user_id=gen_random_uuid(),guest_id=gen_random_uuid()'),{code:'23514'})
  assert.equal((await db.query("SELECT rowsecurity FROM pg_tables WHERE tablename='auth_sessions'")).rows[0].rowsecurity,true)
})

test('disabled email confirmation fails closed before credential exchange',async t=>{
  const provider = {call:async path=>{assert.equal(path,'/settings');return {mailer_autoconfirm:true}}}
  const base = await local(t,createApp({provider,baseUrl:'https://short.example'}))
  for (const action of ['login','register']) {
    const r=await fetch(base+'/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:'test@example.org',password:'Sample123',name:'Test'})})
    assert.equal(r.status,503)
    assert.equal((await r.json()).code,'confirm_required')
  }
})
