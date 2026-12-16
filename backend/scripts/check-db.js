import assert from 'node:assert/strict'
import { PrismaClient } from '@prisma/client'
import { createLink, visit } from '../src/links.js'

const db = new PrismaClient()
const rollback = new Error('Rollback successful check')
try {
  await db.$transaction(async tx => {
    const link = await createLink(tx, 'https://example.org/')
    assert.equal(await visit(tx, link.shortCode), link.originalUrl)
    assert.equal(await tx.clickEvent.count({ where: { urlId: link.id } }), 1)
    throw rollback
  })
} catch (error) {
  if (error !== rollback) {
    console.error('Database check failed:', error.code ?? error.errorCode ?? error.name)
    process.exitCode = 1
  } else {
    console.log('Link and click verified. Test transaction rolled back.')
  }
} finally {
  await db.$disconnect()
}
