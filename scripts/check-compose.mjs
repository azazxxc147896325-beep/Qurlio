import assert from 'node:assert/strict'

const port = Number(process.env.QURLIO_PORT || 8080)
const origin = 'http://127.0.0.1:' + port
let cookie = ''
async function check(path, status = 200, options = {}) {
  const response = await fetch(origin + path, {
    ...options, headers:{Cookie:cookie,...options.headers}, redirect: 'manual', signal: AbortSignal.timeout(10000)
  })
  assert.equal(response.status, status, path + ' returned ' + response.status)
  cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie
  return response
}

assert.match(await (await check('/')).text(), /Qurlio/)
await check('/healthz')
const originalUrl = 'https://example.org/'
const created = await check('/api/urls', 201, {
  method: 'POST', headers: {'Content-Type':'application/json'},
  body: JSON.stringify({ originalUrl })
})
const { id, shortCode, shortUrl } = await created.json()
assert.equal(shortUrl, 'http://localhost:' + port + '/' + shortCode)
const path = '/api/urls/' + id
const qr = await check(path + '/qr')
assert.equal(qr.headers.get('content-type'), 'image/png')
await check(path + '/stats',403)
const redirect = await check('/' + shortCode, 302)
assert.equal(redirect.headers.get('location'), originalUrl)
await check('/api/urls/stats',403)
const history = await (await check('/api/urls')).json()
assert.equal(history.find(link => link.id === id)?.clicks, 1)
console.log('Dashboard, create, QR, redirect and guest history passed:', shortUrl)
const scan=await check('/qr/'+shortCode,302)
assert.equal(scan.headers.get('location'),originalUrl)
await check('/api/urls/compare?ids='+id+'&days=7',403)
await check(path+'/times?days=7&source=qr',403)
const page=await (await check('/api/urls?page=1')).json()
assert.equal(page.clickCount,2)
assert.equal(page.qrCount,undefined)
console.log('Guest click totals and restricted analytics passed')
