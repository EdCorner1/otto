import { neon } from '@neondatabase/serverless'
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http'
import * as schema from './schema'

export type Database = NeonHttpDatabase<typeof schema>

let cachedDb: Database | null = null

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0)
}

export function getDb(): Database {
  if (cachedDb) return cachedDb

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is not configured. Set DATABASE_URL in your environment.')
  }

  const sql = neon(databaseUrl)
  cachedDb = drizzle(sql, { schema })
  return cachedDb
}

/**
 * Lazy database proxy so importing `db` at module evaluation time
 * (e.g. during `next build` without DATABASE_URL set) never crashes.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const instance = getDb()
    const value = Reflect.get(instance, prop, receiver)
    return typeof value === 'function' ? value.bind(instance) : value
  },
})

export * from './schema'
