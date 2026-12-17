const sorts = ['newest', 'oldest', 'most', 'least']

export function parsePage({ q = '', sort = 'newest', page = '1', size = '10', recent = '' }) {
  if (typeof q !== 'string' || q.length > 4096 || q.includes('\0') ||
      !sorts.includes(sort) || !['10','25','50'].includes(size) ||
      typeof page !== 'string' || !/^[1-9]\d{0,5}$/.test(page) ||
      typeof recent !== 'string') return null
  const ids = recent ? recent.toLowerCase().split(',') : []
  if (ids.length > 5 || new Set(ids).size !== ids.length || ids.some(id => !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))) return null
  return { q: q.trim(), sort, page: Number(page), size: Number(size), ids }
}

export async function history(db, analytics, shorten, { q, sort, page, size, ids }, owner) {
  const {counts, qrCount} = await analytics.counts(owner)
  const shortBase = shorten({shortCode:''})
  const terms = [...new Set([q, encodeURI(q), encodeURIComponent(q)])]
  const rows = await db.$queryRaw`
    WITH owned AS (
      SELECT * FROM urls WHERE user_id = ${owner.userId ?? null}::uuid OR guest_id = ${owner.guestId ?? null}::uuid
    ), options AS (
      SELECT ${JSON.stringify(counts)}::jsonb AS counts, ${sort}::text AS ordering,
             ${JSON.stringify(ids)}::jsonb AS recent, ${JSON.stringify(terms)}::jsonb AS terms
    ), matches AS (
      SELECT u.*, COALESCE((o.counts ->> u.id::text)::int, 0) AS clicks,
             (SELECT ord FROM jsonb_array_elements_text(o.recent) WITH ORDINALITY AS r(value,ord)
              WHERE r.value = u.id::text) AS priority
      FROM owned u CROSS JOIN options o
      WHERE strpos(lower(coalesce(u.alias,'')),lower(${q})) > 0
         OR strpos(lower(u.short_code),lower(${q})) > 0
         OR strpos(lower(${shortBase} || u.short_code),lower(${q})) > 0
         OR EXISTS (SELECT FROM jsonb_array_elements_text(o.terms) AS t(term)
                    WHERE strpos(lower(u.original_url),lower(t.term)) > 0)
    ), ranked AS (
      SELECT m.*, row_number() OVER (ORDER BY priority NULLS LAST,
        CASE WHEN o.ordering = 'most' THEN clicks END DESC,
        CASE WHEN o.ordering = 'least' THEN clicks END ASC,
        CASE WHEN o.ordering = 'oldest' THEN created_at END ASC,
        created_at DESC, id) AS position
      FROM matches m CROSS JOIN options o
    ), windowed AS (
      SELECT * FROM ranked ORDER BY position LIMIT ${size} OFFSET ${(page - 1) * size}
    )
    SELECT w.id, w.alias, w.original_url AS "originalUrl", w.short_code AS "shortCode",
           w.created_at AS "createdAt", w.expires_at AS "expiresAt", w.max_visits AS "maxVisits",
           w.quota_used AS "quotaUsed", w.clicks, totals.*
    FROM (SELECT (SELECT count(*)::int FROM matches) AS total,
                 (SELECT count(*)::int FROM owned) AS "linkCount") totals
    LEFT JOIN windowed w ON true ORDER BY w.position`
  const { total, linkCount } = rows[0]
  const items = rows.filter(row => row.id).map(({ total, linkCount, ...link }) =>
    ({ ...link, shortUrl: shorten(link) }))
  return { items, total, linkCount, ...(owner.userId && {qrCount}), clickCount: Object.values(counts).reduce((a,b) => a+b, 0) }
}
