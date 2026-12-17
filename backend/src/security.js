const policy = [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'",
  "frame-ancestors 'none'", "form-action 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://icons.bitwarden.net/"
].join('; ')

export function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': policy,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  })
  next()
}

export function perMinute(limit) {
  const counts = new Map()
  let resetAt = 0
  let timer
  return (req, res, next) => {
    const now = Date.now()
    if (now >= resetAt) {
      counts.clear()
      resetAt = now + 60_000
      clearTimeout(timer)
      timer = setTimeout(() => counts.clear(), 60_000).unref()
    }
    const key = req.ip
    const count = counts.get(key) ?? 0
    if (count >= limit || (!count && counts.size >= 10_000)) {
      res.set('Retry-After', String(Math.ceil((resetAt - now) / 1000)))
      return res.sendStatus(429)
    }
    counts.set(key, count + 1)
    next()
  }
}
