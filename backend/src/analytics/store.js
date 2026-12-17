import { comparison, visitTimes } from './comparison.js'

export function analyticsStore(db) {
  return {
    compare: (query,owner) => comparison(db,owner,query),
    times: (query,owner) => visitTimes(db,owner,query),
    async record(urlId, source = 'link', client) {
      await db.clickEvent.create({ data: { urlId, source, ...client } })
    },
    async counts(owner) {
      const rows = await db.$queryRaw`
        SELECT url_id, count(*)::int AS clicks, count(*) FILTER (WHERE c.source='qr')::int AS qr
        FROM click_events c JOIN urls u ON u.id=c.url_id
        WHERE u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid
        GROUP BY url_id`
      return {
        counts: Object.fromEntries(rows.map(row => [row.url_id, row.clicks])),
        ...(owner.userId && {qrCount: rows.reduce((sum,row) => sum + row.qr, 0)})
      }
    },
    async stats(linkId = null, owner) {
      const rows = await db.$queryRaw`
        SELECT to_char(clicked_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day, device, browser,
               count(*)::int AS clicks
        FROM click_events c JOIN urls u ON u.id=c.url_id
        WHERE (u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid)
          AND (${linkId}::uuid IS NULL OR url_id = ${linkId}::uuid)
        GROUP BY GROUPING SETS ((1),(device),(browser)) ORDER BY 1, clicks DESC`
      const daily = rows.filter(row=>row.day).map(({day,clicks})=>({day,clicks}))
      const distribution = key => rows.filter(row=>row[key]).map(row=>({name:row[key],count:row.clicks}))
      const devices = distribution('device'), browsers = distribution('browser')
      return { devices, browsers, total: daily.reduce((n, row) => n + row.clicks, 0), daily }
    }
  }
}
