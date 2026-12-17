const reserved = new Set(['api','qr','healthz','assets','admin','login','register','auth','dashboard','settings','support','qurlio'])

export function parseControls({customCode,expiresAt=null,maxVisits=null}) {
  if (customCode !== undefined && (typeof customCode !== 'string' ||
    !/^[a-zA-Z0-9_-]{4,32}$/.test(customCode) || reserved.has(customCode.toLowerCase()))) return null
  if (maxVisits !== null && (!Number.isInteger(maxVisits) || maxVisits < 1 || maxVisits > 1000000)) return null
  if (expiresAt !== null && (typeof expiresAt !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(expiresAt) ||
      !(Date.parse(expiresAt) > Date.now()) || new Date(expiresAt).toISOString() !== expiresAt)) return null
  return {customCode,expiresAt:expiresAt && new Date(expiresAt),maxVisits}
}

export const devices = ['mobile','tablet','desktop','bot','other']
export const browsers = ['Edge','Opera','Samsung Internet','Firefox','Chrome','Safari','Bot','Other']

export function classify(header = '') {
  const ua = header.slice(0,512)
  if (/bot|crawler|spider|facebookexternalhit|preview/i.test(ua)) return {device:'bot',browser:'Bot'}
  const device = /ipad|tablet|playbook/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua)) ? 'tablet'
    : /mobile|iphone|ipod|android/i.test(ua) ? 'mobile'
    : /windows|macintosh|linux|cros/i.test(ua) ? 'desktop' : 'other'
  const browser = /Edg(e|A|iOS)?\//i.test(ua) ? 'Edge' : /OPR\/|Opera/i.test(ua) ? 'Opera'
    : /SamsungBrowser/i.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Other'
  return {device,browser}
}
