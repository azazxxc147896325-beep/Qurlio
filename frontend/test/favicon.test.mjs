import test from 'node:test'
import assert from 'node:assert/strict'
import { faviconDomain, faviconInfo } from '../src/faviconDomain.ts'
import { iconCache, loadIcon } from '../src/faviconCache.ts'

const domain = url => faviconDomain(faviconInfo(url).host)

test('only the registrable public domain leaves the browser', async () => {
  assert.equal(await domain('https://tenant.shops.BBC.CO.UK.:8443/path?secret=abc#token'),'bbc.co.uk')
  assert.equal(await domain('https://www.github.com/user'),'github.com')
  for (const url of ['bad','data:,foo','ftp://github.com','https://user:secret@github.com',
    ...['localhost','printer','internal.google.com','dev.local','foo.corp','test.home.arpa',
      '127.1','0x7f000001','10.0.0.1','169.254.169.254','192.168.0.1','172.18.0.2','8.8.8.8',
      '[::1]','[::ffff:192.168.1.1]','[fc00::1]','example.org','foo.invalid','10.0.0.1.nip.io',
      'foo.github.io','co.uk','unknown.notarealtld'].map(host=>'https://'+host)]) {
    assert.equal(await domain(url),undefined,url)
  }
})

test('fallback ignores path, port and case', () => {
  const first = faviconInfo('https://GitHub.com:443/a')
  assert.equal(first.initial,'G')
  assert.equal(first.color,faviconInfo('http://github.com/b').color)
  assert.equal(faviconInfo('bad').initial,'?')
})

test('share in-flight and completed results including failures', async () => {
  let calls = 0
  const get = iconCache(async key => {
    calls++
    if (key==='missing') throw Error()
    return key
  })
  assert.deepEqual(await Promise.all(['ok','ok','missing','missing'].map(get)),['ok','ok',undefined,undefined])
  assert.equal(await get('missing'),undefined)
  assert.equal(await get('ok'),'ok')
  assert.equal(calls,2)
})

test('load once over HTTPS without referrer and leave broken icons hidden', async t => {
  const requests = []
  t.after(()=>{delete globalThis.Image})
  globalThis.Image = class {
    set src(url) { requests.push([url,this.referrerPolicy,this.fetchPriority]); this.onerror() }
  }
  const host = await domain('https://www.github.com/path?secret=token')
  assert.equal(await loadIcon(host),undefined)
  assert.equal(await loadIcon(host),undefined)
  assert.deepEqual(requests,[['https://icons.bitwarden.net/github.com/icon.png','no-referrer','low']])
})
