'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Lock, Mail } from 'lucide-react'
import { signIn } from '@/lib/auth-client'
import { Badge, Button, Card, FieldError, Input, Label } from '@/components/ui'

function getSafeRedirect(raw: string | null, fallbackRole: 'creator' | 'brand' | null): string {
  if (raw) {
    const trimmed = raw.trim()
    if (
      trimmed.startsWith('/') &&
      !trimmed.startsWith('//') &&
      !trimmed.startsWith('/auth/callback') &&
      !trimmed.startsWith('/auth/v1/callback')
    ) {
      return trimmed
    }
  }
  if (fallbackRole) {
    return `/onboarding?role=${fallbackRole}`
  }
  return '/dashboard'
}

function LoginPageInner() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(() => {
    const authError = searchParams.get('error')
    if (authError === 'auth_callback_failed') {
      return 'We could not finish sign-in. Please try again.'
    }
    return null
  })

  const requestedRole = useMemo<'creator' | 'brand' | null>(() => {
    const raw = (searchParams.get('role') || searchParams.get('type') || '').trim().toLowerCase()
    if (raw === 'brand' || raw === 'creator') return raw
    return null
  }, [searchParams])

  const redirectTo = useMemo(
    () => getSafeRedirect(searchParams.get('redirectTo') || searchParams.get('next'), requestedRole),
    [searchParams, requestedRole]
  )

  const loginIntent = useMemo<'creator-onboarding' | 'brand-onboarding' | null>(() => {
    if (redirectTo.startsWith('/onboarding?role=creator') || requestedRole === 'creator') {
      return 'creator-onboarding'
    }
    if (redirectTo.startsWith('/onboarding?role=brand') || requestedRole === 'brand') {
      return 'brand-onboarding'
    }
    return null
  }, [redirectTo, requestedRole])

  const signupHref = useMemo(() => {
    const params = new URLSearchParams()
    if (requestedRole) {
      params.set('role', requestedRole)
    } else if (redirectTo.startsWith('/onboarding?role=brand')) {
      params.set('role', 'brand')
    } else if (redirectTo.startsWith('/onboarding?role=creator')) {
      params.set('role', 'creator')
    }
    if (redirectTo !== '/dashboard' && !redirectTo.startsWith('/onboarding')) {
      params.set('redirectTo', redirectTo)
    }
    const qs = params.toString()
    return qs ? `/signup?${qs}` : '/signup'
  }, [requestedRole, redirectTo])

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { error: signInError } = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
        callbackURL: redirectTo,
      })

      if (signInError) {
        setError(signInError.message || 'Invalid email or password.')
        setLoading(false)
        return
      }

      window.location.assign(redirectTo)
    } catch {
      setError('Could not sign in right now. Please try again.')
      setLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    setGoogleLoading(true)
    setError(null)

    try {
      const { error: socialError } = await signIn.social({
        provider: 'google',
        callbackURL: redirectTo,
      })

      if (socialError) {
        setError(socialError.message || 'Google sign-in is unavailable right now.')
        setGoogleLoading(false)
      }
    } catch {
      setError('Could not start Google sign-in. Please try again.')
      setGoogleLoading(false)
    }
  }

  const isBusy = loading || googleLoading

  return (
    <div className="w-full max-w-md">
      <Card padding="lg" className="shadow-card">
        <div className="mb-6">
          <Badge variant="accent" dot className="mb-3">
            Otto Platform
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Sign in to your creator or brand workspace.
          </p>
        </div>

        {loginIntent && !error && (
          <div className="mb-5 rounded-xl border border-accent/80 bg-accent-soft px-3.5 py-2.5 text-xs font-medium text-ink">
            {loginIntent === 'creator-onboarding'
              ? 'Sign in to continue your creator onboarding — we’ll take you right back.'
              : 'Sign in to continue your brand onboarding — we’ll take you right back.'}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="lg"
          fullWidth
          loading={googleLoading}
          disabled={isBusy}
          onClick={handleGoogleLogin}
          leftIcon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          }
        >
          Continue with Google
        </Button>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-wider">
            <span className="bg-surface px-3 text-muted">or with email</span>
          </div>
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <Label htmlFor="login-email" required>
              Email
            </Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              leftIcon={<Mail className="h-4 w-4" />}
              required
            />
          </div>

          <div>
            <Label htmlFor="login-password" required>
              Password
            </Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={<Lock className="h-4 w-4" />}
              required
            />
            <FieldError message={null} />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={isBusy}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          New to Otto?{' '}
          <Link href={signupHref} className="font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:opacity-80">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md">
          <Card padding="lg">
            <div className="flex justify-center py-10">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-accent border-t-transparent" />
            </div>
          </Card>
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  )
}
