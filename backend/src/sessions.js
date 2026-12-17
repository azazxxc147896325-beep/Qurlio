import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { EncryptJWT, jwtDecrypt, SignJWT, jwtVerify } from 'jose'
import { failure, uuid } from './supabase.js'

const minute = 60_000
const digest = value => createHash('sha256').update(value).digest()
const idOf = token => digest('session:'+token).toString('hex')
const keyOf = token => digest('key:'+token)

function seal(data,token) {
  return new EncryptJWT(data).setProtectedHeader({alg:'dir',enc:'A256GCM'}).encrypt(keyOf(token))
}

export function sessions(db, provider, secure, secret) {
  const key = secret ? digest(secret) : randomBytes(32)
  const options = {httpOnly:true,secure,sameSite:'lax',path:'/'}
  const prefix = secure ? '__Host-q_' : 'q_'
  const read = (req,name) => req.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(prefix+name+'='))?.slice(prefix.length+name.length+1)
  const clear = (res,name) => res.clearCookie(prefix+name,options)
  const pending = new Map()

  async function guest(req,res) {
    const token = read(req,'guest')
    if (token) {
      try {
        const {payload} = await jwtVerify(token,key,{algorithms:['HS256'],audience:'guest',requiredClaims:['exp']})
        if (uuid.test(payload.sub)) return {guestId:payload.sub}
      } catch { /* Invalid or expired guest cookies start with an empty history. */ }
    }
    const guestId = randomUUID()
    const signed = await new SignJWT({}).setProtectedHeader({alg:'HS256'}).setSubject(guestId)
      .setAudience('guest').setExpirationTime('24h').sign(key)
    res.cookie(prefix+'guest',signed,options)
    return {guestId}
  }

  async function pack(data) {
    const {access_token:access, refresh_token:refresh, user} = data
    if (!user?.email_confirmed_at || !user.email || !refresh || !access) throw failure('email_not_confirmed',403)
    const claims = await provider.verify(access)
    if (claims.sub !== user.id || claims.email !== user.email) throw failure('expired',401)
    const name = user.user_metadata?.name
    return {access,refresh,exp:claims.exp,user:{id:user.id,email:user.email,
      name:typeof name === 'string' && name.trim() ? name.trim().slice(0,50) : user.email.split('@')[0]}}
  }

  async function remove(req,res,recovery=false) {
    const name = recovery ? 'reset' : 'session'
    const token = read(req,name)
    clear(res,name)
    if (token) await db.authSession.deleteMany({where:{id:idOf(token),recovery}})
  }

  async function issue(req,res,data,remember,recovery=false) {
    const payload = await pack(data)
    const token = randomBytes(32).toString('base64url')
    const ttl = recovery ? 10*minute : (remember ? 30 : 1)*1440*minute
    await remove(req,res,recovery)
    await db.authSession.deleteMany({where:{expiresAt:{lte:new Date()}}})
    await db.authSession.create({data:{
      id:idOf(token),userId:payload.user.id,sealed:await seal(payload,token),
      expiresAt:new Date(Date.now()+ttl),recovery
    }})
    res.cookie(prefix+(recovery?'reset':'session'),token,{...options,...(remember && !recovery && {maxAge:ttl})})
    return payload.user
  }

  async function load(token,recovery) {
    const id = idOf(token)
    const row = await db.authSession.findUnique({where:{id}})
    if (!row || row.recovery !== recovery || row.expiresAt.getTime() <= Date.now()) throw failure('expired',401)
    let payload
    try { payload = (await jwtDecrypt(row.sealed,keyOf(token))).payload }
    catch { throw failure('expired',401) }
    if (!recovery && payload.exp <= Date.now()/1000 + 60) {
      let next
      try { next = await provider.call('/token?grant_type=refresh_token',{refresh_token:payload.refresh}) }
      catch (e) { throw e.status === 400 ? failure('expired',401) : e }
      payload = await pack(next)
      if (payload.user.id !== row.userId) throw failure('expired',401)
      const changed = await db.authSession.updateMany({where:{id,sealed:row.sealed},data:{sealed:await seal(payload,token)}})
      if (!changed.count) throw failure('expired',401)
    } else {
      const claims = await provider.verify(payload.access)
      if (claims.sub !== row.userId || payload.user.id !== row.userId) throw failure('expired',401)
    }
    return {...payload,id}
  }

  async function current(req,res,recovery=false) {
    const name = recovery ? 'reset' : 'session'
    const token = read(req,name)
    if (!token || !provider) return null
    const key = name+idOf(token)
    if (!pending.has(key)) pending.set(key,load(token,recovery).finally(()=>pending.delete(key)))
    try { return await pending.get(key) }
    catch (e) {
      if (e.status === 401) clear(res,name)
      throw e
    }
  }

  async function rename(req,session,name) {
    await provider.call('/user',{data:{name}},session.access,'PUT')
    const {id,...payload} = session
    payload.user = {...payload.user,name}
    await db.authSession.updateMany({where:{id},data:{sealed:await seal(payload,read(req,'session'))}})
    return payload.user
  }
  return {current,guest,issue,remove,rename}
}
