const colors = ['#dbeafe','#ccfbf1','#ede9fe','#fce7f3','#fef3c7','#dcfce7']

export function faviconInfo(input: string) {
  let url: URL | undefined
  try { url = new URL(input) } catch { /* Invalid links keep the placeholder. */ }
  const host = url?.hostname.replace(/\.$/, '') ?? ''
  let hash = 0
  for (const c of host) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  const allowed = url && ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password &&
    host.includes('.') && !host.endsWith('.') &&
    !/(^|\.)(nip\.io|sslip\.io|localtest\.me|lvh\.me|localhost\.direct)$/.test(host) &&
    !/^[\d.]+$|:|(?:^|\.)(?:localhost|internal|intranet|local|localdomain|lan|corp|home|private|test|invalid|example|arpa|onion)(?:\.|$)/.test(host)
  return {host: allowed ? host : '', initial: host[0]?.toUpperCase() || '?', color: colors[hash % colors.length]}
}

export async function faviconDomain(host: string) {
  if (!host) return
  const { parse } = await import('tldts')
  const { domain, isIcann } = parse(host, {allowPrivateDomains:true})
  if (isIcann && domain && !/^example\.(com|net|org)$/.test(domain)) return domain
}
