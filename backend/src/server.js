import { readFileSync } from 'node:fs'
import { supabase } from './supabase.js'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import QRCode from 'qrcode'
import { analyticsClient, analyticsToken } from './analytics/client.js'
import { createApp } from './app.js'

if (!process.env.DATABASE_URL || !process.env.PUBLIC_BASE_URL) {
  throw new Error('Set DATABASE_URL and PUBLIC_BASE_URL in backend/.env before starting the API')
}

const app = createApp({
  provider:supabase(process.env),
  sessionSecret:process.env.SESSION_SECRET_FILE ? readFileSync(process.env.SESSION_SECRET_FILE,'utf8').trim() : process.env.SESSION_SECRET,
  staticDir: fileURLToPath(new URL('../../frontend/dist/', import.meta.url)),
  proxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
  db: new PrismaClient(),
  analytics: process.env.ANALYTICS_URL
    ? analyticsClient(process.env.ANALYTICS_URL, analyticsToken())
    : undefined,
  baseUrl: process.env.PUBLIC_BASE_URL,
  renderQR: url => QRCode.toBuffer(url)
})
app.listen(Number(process.env.PORT || 3000))
