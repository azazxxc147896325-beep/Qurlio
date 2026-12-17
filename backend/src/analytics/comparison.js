import { uuid } from '../supabase.js'

export function parseComparison({ids, days, before, source}, visits = false) {
  if (typeof ids !== 'string' || ids.length>184 || !['7','30','90'].includes(days)) return null
  const links = ids.toLowerCase().split(',')
  if (links.length > (visits ? 1 : 5) || !links.every(id => uuid.test(id)) ||
      new Set(links).size !== links.length) return null
  if (!visits && (before !== undefined || source !== undefined)) return null
  if (source !== undefined && !['link','qr','unknown'].includes(source)) return null
  let time = null, event = null
  if (before !== undefined) {
    if (typeof before !== 'string' || before.length !== 64) return null
    const [stamp,id] = before.split('_')
    const date = new Date(stamp)
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(stamp) ||
        !Number.isFinite(+date) || date.getUTCFullYear() < 1 ||
        date.toISOString().slice(0,23) !== stamp.slice(0,23) || before[27] !== '_' || !uuid.test(id)) return null
    time = stamp
    event = id
  }
  return {links, days:Number(days), time, event, source:source ?? null}
}

// Let PostgreSQL define today so the graph and the time log use the same Thai calendar.
export async function comparison(db, owner, {links,days}) {
  const rows = await db.$queryRaw`
    WITH bounds AS (
      SELECT (now() AT TIME ZONE 'Asia/Bangkok')::date AS today
    ), visits AS (
      SELECT u.id, b.today, c.source, c.clicked_at AT TIME ZONE 'Asia/Bangkok' AS local_time
      FROM urls u CROSS JOIN bounds b
      LEFT JOIN click_events c ON c.url_id=u.id
        AND c.clicked_at >= ((b.today - (${days}::int-1))::timestamp AT TIME ZONE 'Asia/Bangkok')
        AND c.clicked_at <= now()
      WHERE u.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(links)}::jsonb)::uuid)
        AND (u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid)
    )
    SELECT id, to_char(today,'YYYY-MM-DD') AS today,
      (today - local_time::date) AS age, extract(hour FROM local_time)::int AS hour,
      count(*) FILTER (WHERE source='link')::int AS link,
      count(*) FILTER (WHERE source='qr')::int AS qr,
      count(*) FILTER (WHERE source='unknown')::int AS unknown
    FROM visits
    GROUP BY id, today, GROUPING SETS ((local_time::date), (extract(hour FROM local_time)))`
  const byId = new Map()
  for (const {id,age,hour,link,qr,unknown} of rows) {
    if (!byId.has(id)) byId.set(id,{id,daily:[],hourly:[]})
    const item = byId.get(id)
    if (age != null) item.daily.push({index:days-1-age,link,qr,unknown})
    if (hour != null) item.hourly.push({index:hour,link,qr,unknown})
  }
  if (byId.size !== links.length) return null
  return {today:rows[0].today,items:links.map(id=>byId.get(id))}
}

export async function visitTimes(db,owner,{links,days,time,event,source}) {
  const rows = await db.$queryRaw`
    SELECT c.source, to_char(c.clicked_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS stamp, c.id
    FROM click_events c JOIN urls u ON u.id=c.url_id
    WHERE u.id=${links[0]}::uuid
      AND (u.user_id=${owner.userId ?? null}::uuid OR u.guest_id=${owner.guestId ?? null}::uuid)
      AND c.clicked_at >= (((now() AT TIME ZONE 'Asia/Bangkok')::date - (${days}::int-1))::timestamp AT TIME ZONE 'Asia/Bangkok')
      AND c.clicked_at <= now()
      AND (${source}::text IS NULL OR c.source=${source}::text)
      AND (${time}::text IS NULL OR (c.clicked_at,c.id)<(${time}::timestamptz,${event}::uuid))
    ORDER BY c.clicked_at DESC,c.id DESC LIMIT 21`
  const page = rows.slice(0,20)
  const last = page.at(-1)
  return {items:page.map(({stamp,source})=>({stamp,source})),
    next:rows.length>20 ? last.stamp+'_'+last.id : null}
}
