import express from 'express'
import { createLink, visit } from './links.js'

export function createApp({ db, baseUrl, renderQR }) {
  const app = express()
  const base = new URL(baseUrl)
  const shorten = link => new URL('/' + link.shortCode, base).href
  app.use(express.json({ limit: '16kb' }))

  app.post('/api/urls', async (req, res) => {
    const link = await createLink(db, req.body?.originalUrl)
    if (!link) return res.sendStatus(400)
    res.status(201).json({ ...link, shortUrl: shorten(link) })
  })

  app.get('/api/urls', async (req, res) => {
    const links = await db.url.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { clicks: true } } }
    })
    res.json(links.map(({ _count, ...link }) => ({
      ...link, shortUrl: shorten(link), clicks: _count.clicks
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
    const linkId = res.locals.link?.id ?? null
    const daily = await db.$queryRaw`
      SELECT to_char(clicked_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day,
             count(*)::int AS clicks
      FROM click_events WHERE (${linkId}::uuid IS NULL OR url_id = ${linkId}::uuid)
      GROUP BY 1 ORDER BY 1`
    res.json({ total: daily.reduce((n, row) => n + row.clicks, 0), daily })
  })

  app.get('/:code', async (req, res) => {
    if (req.method !== 'GET') return res.sendStatus(405)
    const target = await visit(db, req.params.code)
    if (!target) return res.sendStatus(404)
    res.set('Cache-Control', 'no-store').redirect(302, target)
  })

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    res.sendStatus(error.status === 400 || error.status === 413 ? error.status : 500)
  })

  return app
}
