'use client'

import Link from 'next/link'
import { CheckCircle2 } from 'lucide-react'
import { Badge, Card } from '@/components/ui'
import { TOTAL_STEPS, stepTitle, type Role } from './types'

export function OnboardingHeader() {
  return (
    <header className="fixed left-4 right-4 top-4 z-50 md:left-8 md:right-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-[#e7e5e0] bg-white/85 px-5 py-3.5 shadow-soft backdrop-blur-md">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="font-display text-lg font-extrabold tracking-tight text-ink">Otto</span>
          <span className="h-2 w-2 rounded-full bg-accent" />
        </Link>
        <Badge variant="outline" size="sm">
          Onboarding
        </Badge>
      </div>
    </header>
  )
}

export function OnboardingProgressBar({ step }: { step: number }) {
  const pct = Math.round((step / TOTAL_STEPS) * 100)

  return (
    <Card padding="md" className="mb-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
            Step {step} of {TOTAL_STEPS}
          </p>
          <h1 className="mt-1 font-display text-[clamp(26px,4vw,36px)] leading-none text-ink">
            {stepTitle(step)}
          </h1>
        </div>
        <Badge variant="default" size="md">
          {pct}% complete
        </Badge>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#efefe9]">
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </Card>
  )
}

export function OnboardingSidebar({
  role,
  creatorHandle,
  brandDestination,
}: {
  role: Role
  creatorHandle: string
  brandDestination: '/dashboard' | '/jobs/new'
}) {
  return (
    <aside className="space-y-4 lg:sticky lg:top-28">
      <Card padding="md">
        <p className="section-label mb-2">What happens next</p>
        <h3 className="font-display text-2xl text-ink">
          {role === 'creator' ? 'Your profile goes live fast.' : 'Your workspace opens fast.'}
        </h3>
        <ul className="mt-4 space-y-3 text-sm text-[#5d5d58]">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
            <span>Every step is saved so you don&apos;t lose momentum.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
            <span>Close the tab and come back later. You&apos;ll resume where you left off.</span>
          </li>
          {role === 'creator' ? (
            <>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                <span>Onboarding becomes a public profile brands can browse immediately.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                <span>You get a live preview before landing in the dashboard.</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                <span>Your company info is saved and routed into the right next step.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                <span>You can post a job immediately or settle into the dashboard first.</span>
              </li>
            </>
          )}
        </ul>
      </Card>

      <div className="rounded-3xl border border-[#e7e5e0] bg-ink p-6 text-white shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/55">
          {role === 'creator' ? 'Live outcome' : 'Landing route'}
        </p>
        <p className="mt-3 break-all font-display text-2xl leading-tight">
          {role === 'creator'
            ? `ottougc.com/${creatorHandle}`
            : brandDestination === '/jobs/new'
              ? 'Post first job'
              : 'Dashboard'}
        </p>
        <p className="mt-3 text-sm text-white/70">
          {role === 'creator'
            ? "We'll send you to the dashboard with a success message once this is done."
            : "We'll carry this choice into the finish step so you land in the right place."}
        </p>
      </div>
    </aside>
  )
}
