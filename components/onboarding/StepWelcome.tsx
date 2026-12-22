'use client'

import { BriefcaseBusiness, Check, Users } from 'lucide-react'
import { cn } from '@/components/ui'
import type { Role } from './types'

type StepWelcomeProps = {
  role: Role
  onSelectRole: (role: Role) => void
}

export function StepWelcome({ role, onSelectRole }: StepWelcomeProps) {
  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">Welcome to Otto</p>
        <h2 className="font-display text-[clamp(30px,5vw,46px)] leading-none text-ink">
          What kind of account do you want?
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          Pick the setup that matches what you&apos;re here to do. You can change details later, but
          this shapes the experience from day one.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelectRole('creator')}
          className={cn(
            'rounded-3xl border p-6 text-left transition-all',
            role === 'creator'
              ? 'border-[#dbe97f] bg-accent-soft shadow-accent'
              : 'border-[#e7e5e0] bg-white hover:-translate-y-0.5 hover:border-[#c8c8c2]'
          )}
        >
          <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-white">
            <Users className="h-5 w-5" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-ink">Creator</h3>
              <p className="mt-2 text-sm text-muted">
                Build your profile, upload your work, and start getting in front of brands.
              </p>
            </div>
            {role === 'creator' && <Check className="h-5 w-5 shrink-0 text-ink" />}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectRole('brand')}
          className={cn(
            'rounded-3xl border p-6 text-left transition-all',
            role === 'brand'
              ? 'border-[#dbe97f] bg-accent-soft shadow-accent'
              : 'border-[#e7e5e0] bg-white hover:-translate-y-0.5 hover:border-[#c8c8c2]'
          )}
        >
          <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-white">
            <BriefcaseBusiness className="h-5 w-5" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl text-ink">Brand</h3>
              <p className="mt-2 text-sm text-muted">
                Set up your company, land in the dashboard fast, and post your first job when
                you&apos;re ready.
              </p>
            </div>
            {role === 'brand' && <Check className="h-5 w-5 shrink-0 text-ink" />}
          </div>
        </button>
      </div>
    </div>
  )
}
