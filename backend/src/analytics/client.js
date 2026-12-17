import { readFileSync } from 'node:fs'

function reportBody({links,days,source,time,event}) {
  return {ids:links.join(','),days:String(days),source:source ?? undefined,
    before:time ? time+'_'+event : undefined}
}

export function analyticsToken() {
  const file = process.env.ANALYTICS_TOKEN_FILE
  return file ? readFileSync(file, 'utf8').trim() : process.env.ANALYTICS_TOKEN
}

export function analyticsClient(base, token, request = fetch) {
  const url = new URL(base)
  if (!token || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Invalid analytics configuration')
  }
  async function call(path, body, owner) {
    try {
      const response = await request(new URL(path, url), {
        method: body ? 'POST' : 'GET',
        headers: { ...(owner && {'X-Qurlio-Owner': owner.userId ? 'user:'+owner.userId : 'guest:'+owner.guestId}),
          Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(3000)
      })
      if (!response.ok) throw new Error('Analytics request failed')
      if (response.status !== 204) return await response.json()
    } catch (cause) {
      throw Object.assign(new Error('Analytics unavailable', { cause }), { status: 503 })
    }
  }
  return {
    record: (urlId,source,client) => call('/events', {urlId,source,...client}),
    compare: (query,owner) => call('/compare',reportBody(query),owner),
    times: (query,owner) => call('/times',reportBody(query),owner),
    counts: owner => call('/counts', undefined, owner),
    stats: (id, owner) => call(id ? '/stats/' + encodeURIComponent(id) : '/stats', undefined, owner)
  }
}
