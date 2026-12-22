'use client'

import { ArrowRight, Check, Sparkles, X } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import type { HealthChecklistItem } from './types'

type ProfileHealthScoreProps = {
  score: number
  checklist: HealthChecklistItem[]
}

export function ProfileHealthScore({ score, checklist }: ProfileHealthScoreProps) {
  const completedCount = checklist.filter((item) => item.done).length
  const firstIncomplete = checklist.find((item) => !item.done) || null

  return (
    <Card padding="md" className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-label mb-1">Launch checklist</p>
          <h2 className="font-display text-2xl text-ink">Creator profile health score</h2>
          <p className="mt-1 text-sm text-muted">
            Hit 100 before sharing your profile to brands.
          </p>
        </div>
        <div className="min-w-[132px] rounded-2xl border border-border bg-canvas px-4 py-3 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Score</p>
          <p className="mt-1 font-display text-3xl text-ink">
            {score}
            <span className="text-base text-muted">/100</span>
          </p>
          <p className="mt-1 text-xs text-muted">
            {completedCount}/{checklist.length} complete
          </p>
        </div>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#ecece7]">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500"
          style={{ width: `${score}%` }}
        />
      </div>

      <div className="mt-4 space-y-2">
        {checklist.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-canvas px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                  item.done
                    ? 'bg-accent-soft text-ink'
                    : 'border border-border bg-white text-muted'
                }`}
              >
                {item.done ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
              </span>
              <p className={`text-sm ${item.done ? 'text-ink' : 'text-muted'}`}>{item.label}</p>
            </div>
            {!item.done ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={item.onJump}
              >
                {item.ctaLabel}
              </Button>
            ) : (
              <Badge variant="success" size="sm">
                Done
              </Badge>
            )}
          </div>
        ))}
      </div>

      {score === 100 ? (
        <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#d9f6a5] bg-accent-soft px-4 py-3 text-sm text-ink">
          <Sparkles className="h-4 w-4" />
          <span>Profile launch-ready. Brands can scan this and trust you fast.</span>
        </div>
      ) : firstIncomplete ? (
        <div className="mt-4 rounded-xl border border-border bg-white px-4 py-3 text-sm text-muted">
          Next best move:{' '}
          <span className="font-semibold text-ink">{firstIncomplete.label}</span>
        </div>
      ) : null}
    </Card>
  )
}
