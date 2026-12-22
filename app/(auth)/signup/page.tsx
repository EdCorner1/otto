'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Lock, Mail, User } from 'lucide-react'
import { signIn, signUp } from '@/lib/auth-client'
import { Badge, Button, Card, Input, Label, Tabs } from '@/components/ui'

type Role = 'creator' | 'brand'

function getSafeRedirect(raw: string | null, role: Role): string {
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
  return `/onboarding?role=${role}`
}

function SignupPageInner() {
  const searchParams = useSearchParams()

  const requestedRole = useMemo<Role>(() => {
    const raw = (searchParams.get('role') || searchParams.get('type') || '').trim().toLowerCase()
    return raw === 'brand' ? 'brand' : 'creator'
  }, [searchParams])

  const [role, setRole] = useState<Role>(requestedRole)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setRole(requestedRole)
  }, [requestedRole])

  const nextPath = useMemo(
    () => getSafeRedirect(searchParams.get('redirectTo') || searchParams.get('next'), role),
    [searchParams, role]
  )

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim() || cleanEmail.split('@')[0] || 'Otto User'

    try {
      const { error: signUpError } = await signUp.email({
        email: cleanEmail,
        password,
        name: cleanName,
        role,
        callbackURL: nextPath,
      })

      if (signUpError) {
        setError(signUpError.message || 'Could not create your account. Please try again.')
        setLoading(false)
        return
      }

      window.location.assign(nextPath)
    } catch {
      setError('Could not create your account right now. Please try again.')
      setLoading(false)
    }
  }

  const handleGoogleSignup = async () => {
    setGoogleLoading(true)
    setError(null)

    try {
      const { error: socialError } = await signIn.social({
        provider: 'google',
        callbackURL: nextPath,
      })

      if (socialError) {
        setError(socialError.message || 'Google sign-up is unavailable right now.')
        setGoogleLoading(false)
      }
    } catch {
      setError('Could not start Google sign-up. Please try again.')
      setGoogleLoading(false)
    }
  }

  const isBusy = loading || googleLoading

  return (
    <div className="w-full max-w-md">
      <Card padding="lg" className="shadow-card">
        <div className="mb-6">
          <Badge variant="accent" dot className="mb-3">
            {role === 'creator' ? 'Free for creators' : 'For tech & AI brands'}
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {role === 'creator'
              ? 'Launch your tech UGC portfolio and land paid briefs.'
              : 'Post briefs and hire vetted tech, AI, and app creators.'}
          </p>
        </div>

        <div className="mb-6">
          <Label>I want to</Label>
          <Tabs
            variant="pill"
            fullWidth
            value={role}
            onChange={(value) => setRole(value === 'brand' ? 'brand' : 'creator')}
            items={[
              { id: 'creator', label: 'Join as Creator' },
              { id: 'brand', label: 'Join as Brand' },
            ]}
          />
        </div>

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
          onClick={handleGoogleSignup}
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

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <Label htmlFor="signup-name" required>
              {role === 'brand' ? 'Your name' : 'Full name'}
            </Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === 'brand' ? 'Alex Morgan' : 'Jordan Lee'}
              leftIcon={<User className="h-4 w-4" />}
              required
            />
          </div>

          <div>
            <Label htmlFor="signup-email" required>
              {role === 'brand' ? 'Work email' : 'Email'}
            </Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === 'brand' ? 'you@company.com' : 'you@creator.com'}
              leftIcon={<Mail className="h-4 w-4" />}
              required
            />
          </div>

          <div>
            <Label htmlFor="signup-password" required hint="Min. 8 characters">
              Password
            </Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              leftIcon={<Lock className="h-4 w-4" />}
              minLength={8}
              required
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            disabled={isBusy}
          >
            {loading
              ? 'Creating account…'
              : role === 'brand'
                ? 'Create brand account'
                : 'Create creator account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link
            href={`/login?redirectTo=${encodeURIComponent(nextPath)}`}
            className="font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:opacity-80"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}

export default function SignupPage() {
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
      <SignupPageInner />
    </Suspense>
  )
}
