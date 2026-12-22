'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Badge, Button, Card, Input } from '@/components/ui'

const QUESTIONS = [
  { id: 'company_name', question: "What's your company called?", type: 'text', placeholder: 'Company name' },
  { id: 'role', question: "What's your role at the company?", type: 'text', placeholder: 'e.g. Head of Marketing' },
  { id: 'industry', question: 'What industry are you in?', type: 'select', options: ['SaaS & Tech', 'AI', 'E-commerce', 'Consumer apps', 'Gaming', 'Other'] },
  { id: 'goal', question: 'What do you want from UGC right now?', type: 'select', options: ['Drive sales', 'Awareness', 'Get more social proof', 'Launch product', 'All of the above'] },
  { id: 'creator_tier', question: 'What creator size do you usually work with?', type: 'select', options: ['Nano (1K - 10K)', 'Micro (10K - 50K)', 'Mid (50K - 250K)', 'Mixed tiers'] },
  { id: 'formats', question: 'What format do you need most?', type: 'select', options: ['UGC ads', 'Product demos', 'Reviews', 'Tutorials', 'Mixed'] },
  { id: 'budget', question: "What's your monthly UGC budget range?", type: 'select', options: ['Under $1K', '$1K - $5K', '$5K - $20K', '$20K+'] },
  { id: 'challenge', question: "What's your biggest challenge with creators?", type: 'select', options: ['Finding fit', 'Quality consistency', 'Slow turnaround', 'Measuring ROI', 'Not sure yet'] },
] as const

export default function BrandWelcomePage() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  const current = QUESTIONS[step]
  const value = answers[current?.id] || ''

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('email')?.trim().toLowerCase()
    const fromStorage = window.localStorage.getItem('otto_waitlist_email')?.trim().toLowerCase()
    setEmail(fromQuery || fromStorage || '')
  }, [])

  const progressPct = useMemo(() => Math.round(((step + 1) / QUESTIONS.length) * 100), [step])

  function next(nextValue: string) {
    const updated = { ...answers, [current.id]: nextValue }
    setAnswers(updated)

    if (step < QUESTIONS.length - 1) {
      setStep((prev) => prev + 1)
      return
    }

    void submit(updated)
  }

  async function submit(payload: Record<string, string>) {
    setSubmitting(true)
    try {
      await fetch('/api/waitlist-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'brand',
          email: email || undefined,
          answers: payload,
        }),
      })
    } catch {
      // non-fatal for UX
    } finally {
      setSubmitting(false)
      setDone(true)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center px-5">
        <Card padding="lg" className="w-full max-w-md text-center shadow-card">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-ink">
            <Check className="h-7 w-7 stroke-[2.5]" aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
            You&apos;re on the list
          </h1>
          <p className="mt-3 text-sm text-muted">
            Thanks for sharing your goals. You can jump straight into your brand workspace now or
            wait for our launch updates.
          </p>
          <div className="mt-7 flex flex-col gap-2.5">
            <Link href="/signup?role=brand">
              <Button variant="primary" size="lg" fullWidth rightIcon={<ArrowRight className="h-4 w-4" />}>
                Create your brand account
              </Button>
            </Link>
            <Link href="/">
              <Button variant="ghost" size="md" fullWidth>
                Back to home
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="fixed top-4 left-4 right-4 z-50 md:left-8 md:right-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-border bg-surface/90 px-5 py-3.5 shadow-card backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-display text-lg font-extrabold tracking-tight text-ink">
              Otto
            </span>
            <span className="h-2 w-2 rounded-full bg-accent" />
          </Link>
          <div className="flex items-center gap-3">
            <Badge variant="default">Brand intake</Badge>
            <Link href="/signup?role=brand">
              <Button variant="primary" size="sm">
                Skip to signup
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-screen w-full max-w-xl items-center px-5 pb-10 pt-28 sm:px-8">
        <Card padding="lg" className="w-full shadow-card">
          <div className="mb-7">
            <div className="mb-2 flex items-center justify-between text-xs font-medium text-muted">
              <span>
                Step {step + 1} of {QUESTIONS.length}
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-border">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div key={current.id}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">
              Brand waitlist
            </p>
            <h1 className="mb-3 font-display text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-ink">
              {current.question}
            </h1>
            <p className="mb-6 text-sm text-muted">
              {email
                ? `Saved for ${email}. These answers help us match you with the right creators.`
                : 'These answers help us match you with the right creators.'}
            </p>

            {current.type === 'text' ? (
              <div className="space-y-4">
                <Input
                  autoFocus
                  value={value}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [current.id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && value.trim()) next(value.trim())
                  }}
                  placeholder={current.placeholder}
                />
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  loading={submitting}
                  disabled={!value.trim() || submitting}
                  onClick={() => value.trim() && next(value.trim())}
                >
                  Continue
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {current.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => next(option)}
                    className={`w-full rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-colors ${
                      value === option
                        ? 'border-ink bg-accent-soft text-ink'
                        : 'border-border bg-surface text-ink hover:border-ink/40 hover:bg-canvas'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between text-sm">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => prev - 1)}
                className="inline-flex items-center gap-1.5 text-muted hover:text-ink transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => next(value)}
              className="inline-flex items-center gap-1.5 text-muted hover:text-ink transition-colors"
            >
              Skip
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </Card>
      </main>
    </div>
  )
}
