import { analyticsStore } from './analytics/store.js'
import { randomBytes } from 'node:crypto'

export function normalizeAlias(input) {
  if (input == null) return null
  if (typeof input !== 'string' || input.length > 80 || /[\u0000-\u001f\u007f]/.test(input)) return undefined
  return input.trim() || null
}

export function destination(originalUrl, base) {
  if (typeof originalUrl !== 'string' || !/^https?:\/\//i.test(originalUrl)) return null
  if (originalUrl.length > 4096 || /[\u0000-\u001f\u007f\\]/.test(originalUrl)) return null
  const authority = originalUrl.slice(originalUrl.indexOf('://') + 3).split(/[/?#]/, 1)[0]
  if (!authority || authority.includes('@')) return null
  const url = URL.parse(originalUrl)
  if (!url || url.username || url.password || url.href.length > 4096) return null
  if (base && url.origin === base.origin && /^\/(qr\/)?[a-zA-Z0-9_-]{4,32}\/?$/i.test(url.pathname)) return null
  return url.href
}

export async function createLink(db, originalUrl, name, owner, {customCode, ...controls} = {}, base) {
  const alias = normalizeAlias(name)
  if (alias === undefined) return null
  const target = destination(originalUrl,base)
  if (!target) return null
  for (let attempt = 1; attempt <= 5; attempt++) {
    const shortCode = customCode ?? randomBytes(6).toString('base64url')
    try {
      return await db.url.create({ data: { originalUrl: target, shortCode, alias, ...controls, ...owner } })
    } catch (error) {
      if (customCode && error.code === 'P2002') throw Object.assign(new Error('Code taken'),{status:409})
      if (error.code !== 'P2002' || attempt === 5) throw error
    }
  }
}

export async function visit(db, shortCode, analytics = analyticsStore(db), source = 'link', client) {
  const link = await db.url.findUnique({ where: { shortCode } })
  if (!link) return null
  if (link.expiresAt && +link.expiresAt <= Date.now()) return 'expired'
  if (link.maxVisits != null) {
    const [claimed] = await db.$queryRaw`
      UPDATE urls SET quota_used = quota_used + 1
      WHERE id=${link.id}::uuid AND quota_used < max_visits
        AND (expires_at IS NULL OR expires_at > clock_timestamp())
      RETURNING original_url AS "originalUrl"`
    if (!claimed) return 'exhausted'
    link.originalUrl = claimed.originalUrl
  }
  try {
    await analytics.record(link.id, source, client)
  } catch (error) {
    if (error.status !== 503) throw error
    console.warn('Analytics unavailable, redirecting without a confirmed click')
  }
  return link.originalUrl
}
