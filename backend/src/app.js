import { parseComparison } from './analytics/comparison.js'
import { uuid } from './supabase.js'
import { authRouter } from './auth.js'
import { sessions } from './sessions.js'
import express from 'express'
import { analyticsStore } from './analytics/store.js'
import { securityHeaders, perMinute } from './security.js'
import { parsePage, history } from './history.js'
import { classify, parseControls } from './controls.js'
import { createLink, visit, normalizeAlias, destination } from './links.js'

export function createApp({ db, baseUrl, renderQR, staticDir, provider, sessionSecret, proxyHops = 0, analytics = analyticsStore(db) }) {
  const app = express()
  const base = new URL(baseUrl)
  if (!['https:', 'http:'].includes(base.protocol) || base.username || base.password ||
      base.pathname !== '/' || base.search || base.hash) throw new Error('Invalid PUBLIC_BASE_URL')
  if (!Number.isSafeInteger(proxyHops) || proxyHops < 0) throw new Error('Invalid TRUST_PROXY_HOPS')
  app.disable('x-powered-by')
  app.set('trust proxy', proxyHops)
  app.use(securityHeaders)
  if (staticDir) app.use(express.static(staticDir))
  const shorten = link => new URL('/' + link.shortCode, base).href
  app.get('/healthz', async (req, res) => {
    await db.url.findFirst({ select: { id: true } })
    res.sendStatus(200)
  })
  app.get('/api/urls/:id/qr', perMinute(120), async (req,res) => {
    if (!uuid.test(req.params.id)) return res.sendStatus(400)
    const link = await db.url.findUnique({where:{id:req.params.id},select:{shortCode:true}})
    if (!link) return res.sendStatus(404)
    res.type('png').send(await renderQR(new URL('/qr/' + link.shortCode,base).href))
  })
  const readLimit = perMinute(120)
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (['cross-site','same-site'].includes(req.get('Sec-Fetch-Site')) ||
        (req.get('Origin') && req.get('Origin') !== base.origin &&
         !(base.protocol === 'http:' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(req.get('Origin'))))) return res.sendStatus(403)
    if (req.method === 'GET' || req.method === 'HEAD') return readLimit(req, res, next)
    next()
  })

  const session = sessions(db,provider,base.protocol === 'https:',sessionSecret)
  app.use('/api/auth', authRouter(db,provider,session))
  const fields = {id:true,shortCode:true,alias:true,originalUrl:true,createdAt:true,expiresAt:true,maxVisits:true,quotaUsed:true}
  app.use('/api/urls',async (req,res,next) => {
    const account = await session.current(req,res)
    if (req.get('X-Qurlio-Account') && req.get('X-Qurlio-Account') !== (account?.user.id ?? 'guest')) return res.sendStatus(401)
    res.locals.owner = account ? {userId:account.user.id} : await session.guest(req,res)
    next()
  })

  app.post('/api/urls', perMinute(10), express.json({ limit: '16kb', inflate: false }), async (req, res) => {
    if (!req.is('application/json')) return res.sendStatus(415)
    const controls = parseControls(req.body ?? {})
    if (!controls) return res.status(400).json({code:'invalid_controls'})
    if ((controls.customCode || controls.expiresAt || controls.maxVisits || req.body?.alias) && !res.locals.owner.userId) return res.sendStatus(403)
    const link = await createLink(db, req.body?.originalUrl, req.body?.alias,res.locals.owner,controls,base)
    if (!link) return res.sendStatus(400)
    res.status(201).json({ id:link.id,shortCode:link.shortCode,originalUrl:link.originalUrl,alias:link.alias,createdAt:link.createdAt, shortUrl: shorten(link), clicks: 0, expiresAt:link.expiresAt,maxVisits:link.maxVisits,quotaUsed:link.quotaUsed })
  })

  app.get('/api/urls', async (req, res) => {
    if (Object.keys(req.query).length) {
      const options = parsePage(req.query)
      if (!options) return res.sendStatus(400)
      return res.json(await history(db, analytics, shorten, options,res.locals.owner))
    }
    const links = await db.url.findMany({where:res.locals.owner, select:fields, orderBy: { createdAt: 'desc' } })
    const {counts} = links.length ? await analytics.counts(res.locals.owner) : {counts:{}}
    res.json(links.map(link => ({
      ...link, shortUrl: shorten(link), clicks: counts[link.id] ?? 0
    })))
  })

  // Only creation, personal history and the public QR route above are available to guests.
  app.use('/api/urls', (req,res,next) => {
    if (!res.locals.owner.userId) return res.sendStatus(403)
    next()
  })

  app.param('ownedId', async (req, res, next, id) => {
    if (!uuid.test(id)) return res.sendStatus(400)
    res.locals.link = await db.url.findUnique({where:{id,...res.locals.owner},select:fields})
    if (!res.locals.link) return res.sendStatus(404)
    next()
  })

  app.patch('/api/urls/:ownedId', perMinute(30), express.json({ limit: '2kb', inflate: false }), async (req, res) => {
    if (!req.is('application/json')) return res.sendStatus(415)
    const alias = normalizeAlias(req.body?.alias)
    if (alias === undefined || req.body?.alias === undefined) return res.sendStatus(400)
    await db.url.update({ where: { id: res.locals.link.id, ...res.locals.owner }, data: { alias } })
    res.json({ alias })
  })

  app.patch('/api/urls/:ownedId/settings', perMinute(20), express.json({limit:'16kb',inflate:false}), async (req,res) => {
    const body = req.body ?? {}
    const originalUrl = destination(body.originalUrl,base)
    if (!originalUrl) return res.sendStatus(400)
    const controls = parseControls(body)
    if (!controls || controls.customCode !== undefined || !('maxVisits' in body) || !('expiresAt' in body)) {
      return res.status(400).json({code:'invalid_controls'})
    }
    const {maxVisits,expiresAt} = controls
    const link = await db.url.update({
      where:{id:res.locals.link.id,...res.locals.owner},
      data:{originalUrl,maxVisits,expiresAt},
      select:fields
    })
    res.json(link)
  })

  app.get(['/api/urls/stats', '/api/urls/:ownedId/stats'], async (req, res) => {
    res.json(await analytics.stats(res.locals.link?.id,res.locals.owner))
  })

  app.get('/api/urls/compare', perMinute(45), async (req,res) => {
    const query = parseComparison(req.query)
    if (!query) return res.sendStatus(400)
    const result = await analytics.compare(query,res.locals.owner)
    if (!result) return res.sendStatus(404)
    res.json(result)
  })

  app.get('/api/urls/:ownedId/times', async (req,res) => {
    const {days,before,source} = req.query
    const query = parseComparison({ids:req.params.ownedId,days,before,source},true)
    if (!query) return res.sendStatus(400)
    res.json(await analytics.times(query,res.locals.owner))
  })

  const limitRedirect = perMinute(240)
  const redirect = source => async (req, res) => {
    if (req.method !== 'GET') return res.sendStatus(405)
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(req.params.code)) return res.sendStatus(404)
    res.set('Cache-Control','no-store')
    const target = await visit(db, req.params.code, analytics, source, classify(req.get('user-agent')))
    if (target === 'expired' || target === 'exhausted') {
      const reason = target === 'expired' ? 'ลิงก์หมดอายุแล้ว' : 'ลิงก์นี้เปิดครบจำนวนแล้ว'
      return res.status(410).type('html').send(`<!doctype html><html lang="th"><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1"><title>${reason} · Qurlio</title>
        <body style="font:16px system-ui;text-align:center;padding:15vh 1rem;color:#162644;background:#f6f8fc">
        <img src="/qurlio-logo.png" width="144" alt="Qurlio"><h1>${reason}</h1><p>กรุณาติดต่อผู้แชร์เพื่อขอลิงก์ใหม่</p></body></html>`)
    }
    if (!target) return res.sendStatus(404)
    res.set('Cache-Control', 'no-store').redirect(302, target)
  }
  app.get('/qr/:code',limitRedirect,redirect('qr'))
  app.get('/:code',limitRedirect,redirect('link'))

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    res.sendStatus([400, 401, 409, 413, 415, 429, 503].includes(error.status) ? error.status : 500)
  })

  return app
}
