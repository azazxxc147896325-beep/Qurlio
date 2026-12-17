import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function migratedDatabase(t, before) {
  const db = new PGlite()
  t.after(() => db.close())
  await applyMigrations(db, before)
  return db
}

export async function applyMigrations(db, before, from) {
  const dir = new URL('../prisma/migrations/', import.meta.url)
  for (const name of (await readdir(dir)).sort().filter(name => /^\d/.test(name))) {
    if (name === before) break
    if (from && name < from) continue
    await db.exec(await readFile(new URL(name + '/migration.sql', dir), 'utf8'))
  }
}
