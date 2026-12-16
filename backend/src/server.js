import express from 'express'
import { fileURLToPath } from 'node:url'
import { PrismaClient } from '@prisma/client'
import QRCode from 'qrcode'
import { createApp } from './app.js'

if (!process.env.DATABASE_URL || !process.env.PUBLIC_BASE_URL) {
  throw new Error('Set DATABASE_URL and PUBLIC_BASE_URL in backend/.env before starting the API')
}

const app = express()
app.use(express.static(fileURLToPath(new URL("../../frontend/dist/", import.meta.url))))
app.use(createApp({
  db: new PrismaClient(),
  baseUrl: process.env.PUBLIC_BASE_URL,
  renderQR: url => QRCode.toBuffer(url)
}))
app.listen(Number(process.env.PORT || 3000))
