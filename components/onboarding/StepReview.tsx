'use client'

import { Avatar, Badge, Card } from '@/components/ui'
import type { OnboardingDraft, Role } from './types'

type StepReviewProps = {
  role: Role
  draft: OnboardingDraft
  creatorId: string | null
  creatorHandle: string
  creatorPreviewName: string
  publicCreatorPreviewPath: string
  viablePortfolioCount: number
}

export function StepReview({
  role,
  draft,
  creatorId,
  creatorHandle,
  creatorPreviewName,
  publicCreatorPreviewPath,
  viablePortfolioCount,
}: StepReviewProps) {
  const filledRateCardsCount = draft.rateCards.filter(
    (r) => r.rateName || r.ratePrice || r.rateDesc
  ).length
  const filledFunFactsCount = draft.funFacts.filter(Boolean).length

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label mb-2">Review</p>
        <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
          {role === 'creator' ? 'Review your creator page.' : "You're ready to roll."}
        </h2>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          {role === 'creator'
            ? 'Check the basics before you finish. Brands will use this page to review your work.'
            : 'Your setup is locked in. Finish onboarding and drop into the workflow you picked.'}
        </p>
      </div>

      {role === 'creator' && creatorId ? (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Card padding="md">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                Ready to publish
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-2xl font-semibold text-ink">{viablePortfolioCount}</p>
                  <p className="mt-1 text-xs text-muted">
                    portfolio video{viablePortfolioCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-2xl font-semibold text-ink">{draft.nicheTags.length}</p>
                  <p className="mt-1 text-xs text-muted">
                    niche tag{draft.nicheTags.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-base font-semibold text-ink">
                    {draft.mainPlatform || 'Platform set'}
                  </p>
                  <p className="mt-1 text-xs text-muted">main channel</p>
                </div>
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-2xl font-semibold text-ink">{filledRateCardsCount}</p>
                  <p className="mt-1 text-xs text-muted">
                    rate card{filledRateCardsCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="rounded-2xl bg-canvas p-4">
                  <p className="text-2xl font-semibold text-ink">{filledFunFactsCount}</p>
                  <p className="mt-1 text-xs text-muted">
                    fun fact{filledFunFactsCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            </Card>

            <div className="rounded-3xl border border-[#e7e5e0] bg-ink p-5 text-white shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/55">
                Public URL
              </p>
              <p className="mt-3 break-all font-display text-xl leading-tight">
                ottougc.com/{creatorHandle}
              </p>
              <a
                href={publicCreatorPreviewPath}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-accent px-4 py-3 text-sm font-semibold text-ink transition hover:bg-accent-hover"
              >
                Open public profile
              </a>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[#e7e5e0] bg-[#f7f7f3] shadow-soft">
            <div className="flex flex-col gap-3 border-b border-[#e7e5e0] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-ink">Profile preview</p>
                <p className="text-xs text-muted">{publicCreatorPreviewPath}</p>
              </div>
              <a
                href={publicCreatorPreviewPath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-[#d9d9d2] px-4 py-2 text-sm font-semibold text-ink transition hover:bg-canvas"
              >
                Open in new tab
              </a>
            </div>
            <iframe
              title="Creator profile preview"
              src={publicCreatorPreviewPath}
              className="h-[680px] w-full bg-white"
            />
          </div>
        </div>
      ) : role === 'creator' ? (
        <Card padding="md" className="bg-canvas">
          <div className="flex items-start gap-4">
            <Avatar
              src={draft.avatarUrl || undefined}
              name={creatorPreviewName}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-2xl text-ink">{creatorPreviewName}</h3>
                {draft.followerRange && <Badge variant="accent">{draft.followerRange}</Badge>}
              </div>
              <p className="mt-1 text-sm text-muted">@{creatorHandle}</p>
              <p className="mt-3 text-sm leading-relaxed text-[#4f4f4f]">
                {draft.bio || 'Your bio will appear here.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {draft.nicheTags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <Card padding="md" className="bg-canvas">
          <div className="space-y-3">
            <p className="text-sm text-muted">Brand setup preview</p>
            <h3 className="font-display text-3xl text-ink">
              {draft.companyName || `${draft.firstName} ${draft.lastName}`.trim() || 'Your brand'}
            </h3>
            <p className="max-w-2xl text-sm leading-relaxed text-[#4f4f4f]">
              {draft.companyDescription || 'Your company description will appear here.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {draft.industry && <Badge variant="outline">{draft.industry}</Badge>}
              <Badge variant="accent">
                Next stop: {draft.brandDestination === '/jobs/new' ? 'Post first job' : 'Dashboard'}
              </Badge>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
