import { PrismaClient } from '@prisma/client'
import { createAnalyticsApp } from './app.js'
import { analyticsToken } from './client.js'

const app = createAnalyticsApp({ db: new PrismaClient(), token: analyticsToken() })
app.listen(Number(process.env.PORT || 3001))
