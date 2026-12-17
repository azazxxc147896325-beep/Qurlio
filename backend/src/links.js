import { analyticsStore } from './analytics/store.js'
import { randomBytes } from 'node:crypto'

export function normalizeAlias(input) {
  if (input == null) return null
  if (typeof input !== 'string' || input.length > 80 || /[\u0000-\u001f\u007f]/.test(input)) return undefined
  return input.trim() || null
}

export async function createLink(db, originalUrl, name, owner) {
  const alias = normalizeAlias(name)
  if (alias === undefined) return null
  if (typeof originalUrl !== 'string' || !/^https?:\/\//i.test(originalUrl)) return null
  if (originalUrl.length > 4096 || /[\u0000-\u001f\u007f\\]/.test(originalUrl)) return null
  const authority = originalUrl.slice(originalUrl.indexOf('://') + 3).split(/[/?#]/, 1)[0]
  if (!authority || authority.includes('@')) return null
  const url = URL.parse(originalUrl)
  if (!url || url.username || url.password || url.href.length > 4096) return null
  for (let attempt = 1; attempt <= 5; attempt++) {
    const shortCode = randomBytes(6).toString('base64url')
    try {
      return await db.url.create({ data: { originalUrl: url.href, shortCode, alias, ...owner } })
    } catch (error) {
      if (error.code !== 'P2002' || attempt === 5) throw error
    }
  }
}

export async function visit(db, shortCode, analytics = analyticsStore(db), source = 'link') {
  const link = await db.url.findUnique({ where: { shortCode } })
  if (!link) return null
  try {
    await analytics.record(link.id, source)
  } catch (error) {
    if (error.status !== 503) throw error
    console.warn('Analytics unavailable, redirecting without a confirmed click')
  }
  return link.originalUrl
}
