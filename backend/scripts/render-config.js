export function renderConfig({ DIRECT_URL, RENDER_EXTERNAL_URL, PORT }) {
  const connection = URL.parse(DIRECT_URL)
  if (!connection || !['postgresql:', 'postgres:'].includes(connection.protocol) ||
      !connection.hostname.endsWith('.pooler.supabase.com') || connection.port !== '5432' ||
      !connection.password || connection.pathname !== '/postgres') {
    throw new Error('Set DIRECT_URL to the Supabase session pooler URI (port 5432)')
  }
  const external = URL.parse(RENDER_EXTERNAL_URL)
  if (external?.protocol !== 'https:' || external.username || external.password) {
    throw new Error('Missing Render HTTPS URL')
  }
  connection.search = ''
  connection.searchParams.set('schema', 'qurlio_demo')
  connection.searchParams.set('sslmode', 'require')
  connection.searchParams.set('connection_limit', '2')
  return {
    DATABASE_URL: connection.href,
    DIRECT_URL: connection.href,
    PUBLIC_BASE_URL: external.origin,
    ANALYTICS_URL: 'http://127.0.0.1:' + (Number(PORT) === 3001 ? 3002 : 3001)
  }
}
