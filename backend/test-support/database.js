import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function migratedDatabase(t) {
  const db = new PGlite()
  t.after(() => db.close())
  const dir = new URL('../prisma/migrations/', import.meta.url)
  for (const name of (await readdir(dir)).sort().filter(name => /^\d/.test(name))) {
    await db.exec(await readFile(new URL(name + '/migration.sql', dir), 'utf8'))
  }
  return db
}
