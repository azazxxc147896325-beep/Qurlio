import express from 'express'
import { analyticsStore } from './analytics/store.js'
import { securityHeaders, perMinute } from './security.js'
import { createLink, visit } from './links.js'

export function createApp({ db, baseUrl, renderQR, staticDir, proxyHops = 0, analytics = analyticsStore(db) }) {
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
  const readLimit = perMinute(120)
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.get('Sec-Fetch-Site') === 'cross-site') return res.sendStatus(403)
    if (req.method === 'GET' || req.method === 'HEAD') return readLimit(req, res, next)
    next()
  })

  app.post('/api/urls', perMinute(10), express.json({ limit: '16kb', inflate: false }), async (req, res) => {
    if (!req.is('application/json')) return res.sendStatus(415)
    const link = await createLink(db, req.body?.originalUrl)
    if (!link) return res.sendStatus(400)
    res.status(201).json({ ...link, shortUrl: shorten(link) })
  })

  app.get('/api/urls', async (req, res) => {
    const links = await db.url.findMany({ orderBy: { createdAt: 'desc' } })
    const counts = links.length ? await analytics.counts() : {}
    res.json(links.map(link => ({
      ...link, shortUrl: shorten(link), clicks: counts[link.id] ?? 0
    })))
  })

  app.param('id', async (req, res, next, id) => {
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return res.sendStatus(400)
    res.locals.link = await db.url.findUnique({ where: { id } })
    if (!res.locals.link) return res.sendStatus(404)
    next()
  })

  app.get('/api/urls/:id/qr', async (req, res) => {
    res.type('png').send(await renderQR(shorten(res.locals.link)))
  })

  app.get(['/api/urls/stats', '/api/urls/:id/stats'], async (req, res) => {
    res.json(await analytics.stats(res.locals.link?.id))
  })

  app.get('/:code', perMinute(240), async (req, res) => {
    if (req.method !== 'GET') return res.sendStatus(405)
    if (!/^[A-Za-z0-9_-]{8}$/.test(req.params.code)) return res.sendStatus(404)
    const target = await visit(db, req.params.code, analytics)
    if (!target) return res.sendStatus(404)
    res.set('Cache-Control', 'no-store').redirect(302, target)
  })

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    res.sendStatus([400, 413, 415, 503].includes(error.status) ? error.status : 500)
  })

  return app
}
