import { parseComparison } from './comparison.js'
import { devices, browsers } from '../controls.js'
import express from 'express'
import { timingSafeEqual } from 'node:crypto'
import { analyticsStore } from './store.js'

const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

export function createAnalyticsApp({ db, token }) {
  if (!token) throw new Error('Missing analytics token')
  const app = express()
  const store = analyticsStore(db)
  const expected = Buffer.from('Bearer ' + token)
  app.disable('x-powered-by')
  app.get('/healthz', async (req, res) => {
    await db.clickEvent.findFirst({ select: { id: true } })
    res.sendStatus(200)
  })
  app.use((req, res, next) => {
    const auth = Buffer.from(req.get('authorization') ?? '')
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) return res.sendStatus(401)
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.post('/events', express.json({ limit: '1kb' }), async (req, res) => {
    const id = req.body?.urlId
    if (typeof id !== 'string' || !uuid.test(id)) return res.sendStatus(400)
    const source = req.body.source ?? 'link'
    if (!['link','qr'].includes(source)) return res.sendStatus(400)
    const {device,browser} = req.body
    if ((device !== undefined || browser !== undefined) &&
        (!devices.includes(device) || !browsers.includes(browser))) return res.sendStatus(400)
    await store.record(id,source,{device,browser})
    res.sendStatus(204)
  })
  app.use((req,res,next) => {
    const [kind,id,extra] = (req.get('X-Qurlio-Owner') || '').split(':')
    if (extra !== undefined || !['user','guest'].includes(kind) || !uuid.test(id)) return res.sendStatus(400)
    res.locals.owner = kind === 'user' ? {userId:id} : {guestId:id}
    next()
  })
  app.get('/counts', async (req, res) => res.json(await store.counts(res.locals.owner)))
  app.use((req,res,next) => {
    if (!res.locals.owner.userId) return res.sendStatus(403)
    next()
  })
  app.post(['/compare','/times'], express.json({limit:'1kb'}), async (req,res) => {
    const times = req.path === '/times'
    const query = parseComparison(req.body ?? {}, times)
    if (!query) return res.sendStatus(400)
    res.json(await store[times ? 'times' : 'compare'](query,res.locals.owner))
  })
  app.get(['/stats', '/stats/:id'], async (req, res) => {
    if (req.params.id && !uuid.test(req.params.id)) return res.sendStatus(400)
    res.json(await store.stats(req.params.id,res.locals.owner))
  })
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    res.sendStatus([400, 413, 415].includes(err.status) ? err.status : 503)
  })
  return app
}
