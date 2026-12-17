import express from 'express'
import { perMinute } from './security.js'
import { failure } from './supabase.js'

function emailOf(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw failure('invalid_email')
  return email
}

function nameOf(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 50 || /[\u0000-\u001f\u007f]/.test(name)) throw failure('invalid_name')
  return name
}

function passwordOf(body) {
  const password = body?.password
  if (typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      !/\p{L}/u.test(password) || !/\d/.test(password)) throw failure('weak_password')
  return password
}

export function authRouter(db,provider,sessions) {
  const auth = express.Router()
  auth.get('/session',async (req,res) => {
    const session = await sessions.current(req,res)
    if (!session) await sessions.guest(req,res)
    res.json({user:session?.user ?? null,enabled:!!provider})
  })
  auth.use((req,res,next) => {
    if (req.method !== 'POST' || !req.is('application/json')) return res.sendStatus(415)
    if (!provider) throw failure('not_configured',503)
    next()
  },express.json({limit:'4kb',inflate:false}))

  async function requireConfirmation() {
    const settings = await provider.call('/settings',undefined,undefined,'GET')
    if (settings.mailer_autoconfirm !== false) throw failure('confirm_required',503)
  }
  const mail = perMinute(5)
  auth.post('/register',perMinute(5), async (req,res) => {
    await requireConfirmation()
    const result = await provider.call('/signup',{email:emailOf(req.body),password:passwordOf(req.body),data:{name:nameOf(req.body)}})
    if (result.access_token) throw failure('confirm_required',503)
    res.json({ok:true})
  })
  auth.post('/resend',mail,async (req,res) => {
    await provider.call('/resend',{email:emailOf(req.body),type:'signup'})
    res.json({ok:true})
  })
  auth.post('/forgot',mail,async (req,res) => {
    const email = emailOf(req.body)
    // Return before delivery so SMTP timing and errors cannot identify registered addresses.
    void provider.call('/recover',{email}).catch(()=>{})
    res.json({ok:true})
  })
  auth.post('/login',perMinute(10),async (req,res) => {
    const email = emailOf(req.body)
    const {password,remember} = req.body
    if (typeof password !== 'string' || !password || password.length > 128) throw failure('invalid_credentials')
    await requireConfirmation()
    const data = await provider.call('/token?grant_type=password',{email,password})
    res.json({user:await sessions.issue(req,res,data,remember === true)})
  })
  auth.post('/verify',perMinute(10),async (req,res) => {
    const email = emailOf(req.body)
    const {token,type} = req.body
    if (typeof token !== 'string' || !/^\d{6}$/.test(token) || !['signup','recovery'].includes(type)) throw failure('invalid_otp')
    const data = await provider.call('/verify',{email,token,type})
    const recovery = type === 'recovery'
    const user = await sessions.issue(req,res,data,false,recovery)
    res.json(recovery ? {recovery:true} : {user})
  })
  auth.post(['/reset','/password'],perMinute(5),async (req,res) => {
    const recovery = req.path === '/reset'
    const password = passwordOf(req.body)
    const session = await sessions.current(req,res,recovery)
    if (!session) throw failure('expired',401)
    if (recovery) {
      const used = await db.authSession.deleteMany({where:{id:session.id,recovery:true}})
      if (!used.count) throw failure('expired',401)
      await sessions.remove(req,res,true)
    } else {
      const current = req.body.current
      if (typeof current !== 'string' || !current) throw failure('invalid_credentials')
      const checked = await provider.call('/token?grant_type=password',{email:session.user.email,password:current})
      if (checked.user?.id !== session.user.id) throw failure('invalid_credentials')
      await provider.call('/logout?scope=local',undefined,checked.access_token)
    }
    const credentials = recovery ? {password} : {password,current_password:req.body.current}
    await provider.call('/user',credentials,session.access,'PUT')
    await db.authSession.deleteMany({where:{userId:session.user.id}})
    await sessions.remove(req,res)
    await provider.call('/logout?scope=global',undefined,session.access).catch(()=>{})
    res.json({ok:true})
  })
  auth.post('/profile',perMinute(10),async (req,res) => {
    const session = await sessions.current(req,res)
    if (!session) throw failure('expired',401)
    res.json({user:await sessions.rename(req,session,nameOf(req.body))})
  })
  auth.post('/logout',async (req,res) => {
    const session = await sessions.current(req,res).catch(()=>null)
    await sessions.remove(req,res)
    await sessions.remove(req,res,true)
    if (session) await provider.call('/logout?scope=local',undefined,session.access).catch(()=>{})
    res.json({ok:true})
  })
  auth.use((err,req,res,next) => {
    if (![400,401,403,429,503].includes(err.status)) return next(err)
    res.status(err.status).json({code:err.type ? 'rejected' : err.code})
  })
  return auth
}
