import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { db } from '@/db'
import * as schema from '@/db/schema'

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()

const appUrl =
  process.env.BETTER_AUTH_URL?.trim() ||
  process.env.NEXT_PUBLIC_APP_URL?.trim() ||
  'http://localhost:3000'

const trustedOrigins = Array.from(
  new Set(
    [
      'https://ottougc.com',
      'https://www.ottougc.com',
      'http://localhost:3000',
      process.env.NEXT_PUBLIC_APP_URL?.trim(),
      process.env.BETTER_AUTH_URL?.trim(),
    ].filter((origin): origin is string => Boolean(origin))
  )
)

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
  }),
  secret:
    process.env.BETTER_AUTH_SECRET ||
    'otto-build-time-placeholder-secret-replace-in-production',
  baseURL: appUrl,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'creator',
        input: true,
      },
    },
  },
  plugins: [nextCookies()],
})

export type Auth = typeof auth
export type AuthSession = typeof auth.$Infer.Session
export type AuthUser = AuthSession['user']
