import { PrismaClient } from '@prisma/client'
import { createAnalyticsApp } from './app.js'
import { analyticsToken } from './client.js'

const app = createAnalyticsApp({ db: new PrismaClient(), token: analyticsToken() })
app.listen(Number(process.env.PORT || 3001), process.env.ANALYTICS_HOST || '0.0.0.0', () => {
  process.send?.('ready')
})
