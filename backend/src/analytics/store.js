import { comparison, visitTimes } from './comparison.js'

export function analyticsStore(db) {
  return {
    compare: (query,owner) => comparison(db,owner,query),
    times: (query,owner) => visitTimes(db,owner,query),
    async record(urlId, source = 'link') {
      await db.clickEvent.create({ data: { urlId, source } })
    },
    async counts(owner) {
      const rows = await db.$queryRaw`
        SELECT url_id, count(*)::int AS clicks, count(*) FILTER (WHERE c.source='qr')::int AS qr
        FROM click_events c JOIN urls u ON u.id=c.url_id
        WHERE u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid
        GROUP BY url_id`
      return {
        counts: Object.fromEntries(rows.map(row => [row.url_id, row.clicks])),
        qrCount: rows.reduce((sum,row) => sum + row.qr, 0)
      }
    },
    async stats(linkId = null, owner) {
      const daily = await db.$queryRaw`
        SELECT to_char(clicked_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day,
               count(*)::int AS clicks
        FROM click_events c JOIN urls u ON u.id=c.url_id
        WHERE (u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid)
          AND (${linkId}::uuid IS NULL OR url_id = ${linkId}::uuid)
        GROUP BY 1 ORDER BY 1`
      return { total: daily.reduce((n, row) => n + row.clicks, 0), daily }
    }
  }
}
