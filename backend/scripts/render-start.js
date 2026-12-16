import { execFileSync, fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { renderConfig } from './render-config.js'

Object.assign(process.env, renderConfig(process.env))
process.env.ANALYTICS_TOKEN = randomBytes(32).toString('hex')

execFileSync('./node_modules/.bin/prisma', ['migrate', 'deploy'], { stdio: 'inherit' })
const db = new PrismaClient()
try {
  const [row] = await db.$queryRaw`
    SELECT current_schema() AS active_schema,
      to_regclass('urls') = to_regclass('qurlio_demo.urls') AS urls_ok,
      to_regclass('click_events') = to_regclass('qurlio_demo.click_events') AS events_ok`
  if (row?.active_schema !== 'qurlio_demo' || !row.urls_ok || !row.events_ok) {
    throw new Error('Refusing to serve outside the demo schema')
  }
} finally {
  await db.$disconnect()
}

const analytics = fork('./src/analytics/server.js', [], {
  env: { ...process.env, PORT: new URL(process.env.ANALYTICS_URL).port, ANALYTICS_HOST: '127.0.0.1' }
})
analytics.once('exit', () => process.exit(1))
process.on('exit', () => analytics.kill())
const ready = await new Promise(resolve => {
  const timeout = setTimeout(() => resolve(false), 15000)
  analytics.once('message', message => {
    clearTimeout(timeout)
    resolve(message === 'ready')
  })
})
if (!ready) throw new Error('Analytics did not start')
await import('../src/server.js')
