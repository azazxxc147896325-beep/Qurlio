import { createRemoteJWKSet, jwtVerify, decodeJwt, decodeProtectedHeader } from 'jose'

export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function failure(code, status = 400) {
  return Object.assign(new Error(code), { code, status })
}

export function supabase({SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_JWT_ALG: alg = 'ES256'}) {
  if (!url && !key) return null
  const origin = new URL(url)
  if (!key || key.startsWith('sb_secret_') || !['ES256','RS256','HS256'].includes(alg) ||
      origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/' ||
      (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && (['localhost','127.0.0.1','host.docker.internal'].includes(origin.hostname) ||
        (process.env.NODE_ENV === 'test' && origin.hostname === 'fixture'))))) {
    throw new Error('Invalid Supabase Auth configuration')
  }
  const issuer = origin.origin + '/auth/v1'
  const jwks = createRemoteJWKSet(new URL(issuer+'/.well-known/jwks.json'), {timeoutDuration:5000})

  async function call(path, body, token, method = 'POST') {
    let response
    try {
      response = await fetch(issuer+path, {
        method, signal:AbortSignal.timeout(10000), redirect:'error',
        headers:{ apikey:key, 'Content-Type':'application/json', ...(token && {Authorization:'Bearer '+token}) },
        body:JSON.stringify(body)
      })
    } catch { throw failure('unavailable',503) }
    const data = await response.json().catch(()=>null)
    if (response.status === 429) throw failure('limited',429)
    if (response.status >= 500) throw failure('unavailable',503)
    if (!response.ok) {
      const code = data?.error_code
      const known = ['email_not_confirmed','otp_expired','weak_password','same_password','invalid_credentials','over_email_send_rate_limit','email_address_not_authorized','reauthentication_needed']
      throw failure(known.includes(code) ? code : 'rejected')
    }
    if (!data && response.status !== 204) throw failure('unavailable',503)
    return data
  }

  async function verify(token) {
    let claims
    try {
      if (alg === 'HS256') {
        if (decodeProtectedHeader(token).alg !== alg) throw failure('invalid')
        const user = await call('/user',undefined,token,'GET')
        claims = decodeJwt(token)
        if (user.id !== claims.sub || !user.email_confirmed_at) throw failure('invalid')
      } else {
        const result = await jwtVerify(token,jwks,{
          issuer, audience:'authenticated', algorithms:[alg], requiredClaims:['sub','exp','session_id']
        })
        claims = result.payload
      }
    } catch (err) {
      if (err.code === 'ERR_JWT_EXPIRED') throw failure('expired',401)
      if (err.status === 503 || err.code === 'ERR_JWKS_TIMEOUT' || err instanceof TypeError) throw failure('unavailable',503)
      throw failure('expired',401)
    }
    if (!uuid.test(claims.sub) || !uuid.test(claims.session_id) || claims.iss !== issuer ||
        claims.aud !== 'authenticated' || claims.role !== 'authenticated' || claims.is_anonymous ||
        !Number.isSafeInteger(claims.exp) || claims.exp <= Date.now()/1000) throw failure('expired',401)
    return claims
  }
  return {call,verify}
}
