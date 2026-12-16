export function analyticsStore(db) {
  return {
    async record(urlId) {
      await db.clickEvent.create({ data: { urlId } })
    },
    async counts() {
      const groups = await db.clickEvent.groupBy({ by: ['urlId'], _count: { _all: true } })
      return Object.fromEntries(groups.map(row => [row.urlId, row._count._all]))
    },
    async stats(linkId = null) {
      const daily = await db.$queryRaw`
        SELECT to_char(clicked_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day,
               count(*)::int AS clicks
        FROM click_events WHERE (${linkId}::uuid IS NULL OR url_id = ${linkId}::uuid)
        GROUP BY 1 ORDER BY 1`
      return { total: daily.reduce((n, row) => n + row.clicks, 0), daily }
    }
  }
}
