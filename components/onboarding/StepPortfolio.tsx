'use client'

import { ChangeEvent, useMemo, useRef, useState } from 'react'
import { Check, CheckCircle2, ShieldCheck, Timer, Trash2, Video } from 'lucide-react'
import { Button, Card, EmptyState, Input, Label, Select, Tabs, cn } from '@/components/ui'
import {
  PORTFOLIO_CATEGORIES,
  inferPortfolioThumbnail,
  isDirectVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'
import {
  MAX_PORTFOLIO_ITEMS,
  MIN_PORTFOLIO_ITEMS,
  type OnboardingDraft,
  type PortfolioItem,
  type Role,
} from './types'

type StepPortfolioProps = {
  role: Role
  draft: OnboardingDraft
  viablePortfolioCount: number
  portfolioUploading: boolean
  onUpdate: (patch: Partial<OnboardingDraft>) => void
  onUploadVideo: (event: ChangeEvent<HTMLInputElement>) => void
  onRemoveVideo: (index: number) => void
}

function PreviewPortfolioCard({ item }: { item: PortfolioItem }) {
  const thumbnail = item.thumbnailUrl || inferPortfolioThumbnail(item.url, item.platform)
  const isDirectVideo = isDirectVideoUrl(item.url)

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <div className="relative aspect-[4/5] bg-[#111111]">
        {isDirectVideo ? (
          <video src={item.url} controls className="h-full w-full object-cover" />
        ) : thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnail}
            alt={item.caption || 'Portfolio video'}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-white/70">
            Video sample
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-sm font-medium text-ink">
          {item.caption || 'Portfolio sample'}
        </p>
      </div>
    </div>
  )
}

export function StepPortfolio({
  role,
  draft,
  viablePortfolioCount,
  portfolioUploading,
  onUpdate,
  onUploadVideo,
  onRemoveVideo,
}: StepPortfolioProps) {
  const portfolioInputRef = useRef<HTMLInputElement | null>(null)
  const [portfolioCategoryTab, setPortfolioCategoryTab] =
    useState<(typeof PORTFOLIO_CATEGORIES)[number]>('All')

  const categoryTabItems = useMemo(() => {
    return PORTFOLIO_CATEGORIES.map((category) => ({
      id: category,
      label: category,
      count:
        category === 'All'
          ? draft.portfolioItems.length
          : draft.portfolioItems.filter(
              (item) => normalizePortfolioCategory(item.category) === category
            ).length,
    }))
  }, [draft.portfolioItems])

  const filteredPortfolioEntries = useMemo(() => {
    return draft.portfolioItems
      .map((item, index) => ({ item, index }))
      .filter(
        ({ item }) =>
          portfolioCategoryTab === 'All' ||
          normalizePortfolioCategory(item.category) === portfolioCategoryTab
      )
  }, [draft.portfolioItems, portfolioCategoryTab])

  if (role === 'brand') {
    return (
      <div className="space-y-8">
        <div>
          <p className="section-label mb-2">Where to next?</p>
          <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
            Choose your first landing spot.
          </h2>
          <p className="mt-3 text-sm text-muted">
            You can drop into the dashboard or jump straight into posting your first job.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              value: '/dashboard' as const,
              title: 'Go to dashboard',
              description: 'Land in Otto, explore creators, and get familiar before posting.',
            },
            {
              value: '/jobs/new' as const,
              title: 'Post first job',
              description:
                'Head straight into creating your first brief while the momentum is high.',
            },
          ].map((option) => {
            const active = draft.brandDestination === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onUpdate({ brandDestination: option.value })}
                className={cn(
                  'rounded-3xl border p-6 text-left transition',
                  active
                    ? 'border-[#dbe97f] bg-accent-soft shadow-accent'
                    : 'border-border bg-white hover:border-ink/25'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl text-ink">{option.title}</h3>
                    <p className="mt-2 text-sm text-muted">{option.description}</p>
                  </div>
                  {active && <Check className="h-5 w-5 shrink-0 text-ink" />}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">Portfolio</p>
        <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
          Add the work you want brands to remember.
        </h2>
        <p className="mt-3 text-sm text-muted">
          Add at least {MIN_PORTFOLIO_ITEMS} valid portfolio videos to continue. You can upload up
          to {MAX_PORTFOLIO_ITEMS}. These videos shape first impressions on your public profile.
        </p>
      </div>

      <div className="grid gap-3 rounded-3xl border border-border bg-canvas p-4 sm:grid-cols-3">
        {[
          {
            icon: CheckCircle2,
            title: 'Clear opening',
            body: 'Hook in the first 2 seconds so brands quickly understand the concept.',
          },
          {
            icon: Timer,
            title: 'Tight pacing',
            body: 'Keep edits clean and fast so the product story lands quickly.',
          },
          {
            icon: ShieldCheck,
            title: 'Proof of fit',
            body: 'Show range across product types and styles, not one repeated format.',
          },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div key={item.title} className="rounded-2xl border border-border bg-white px-4 py-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                <Icon className="h-3.5 w-3.5" />
                {item.title}
              </p>
              <p className="mt-1 text-sm text-[#4f4f49]">{item.body}</p>
            </div>
          )
        })}
      </div>

      <div className="rounded-3xl border border-dashed border-[#d7d7d1] bg-canvas p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-lg font-semibold text-ink">Portfolio uploads</p>
            <p className="mt-1 text-sm text-muted">
              MP4, MOV, WebM, or M4V · up to 100MB each · {draft.portfolioItems.length}/
              {MAX_PORTFOLIO_ITEMS} added · {viablePortfolioCount}/{MIN_PORTFOLIO_ITEMS} minimum
              ready
            </p>
          </div>
          <div>
            <input
              ref={portfolioInputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v"
              className="hidden"
              onChange={onUploadVideo}
              disabled={portfolioUploading || draft.portfolioItems.length >= MAX_PORTFOLIO_ITEMS}
            />
            <Button
              type="button"
              variant="secondary"
              loading={portfolioUploading}
              disabled={draft.portfolioItems.length >= MAX_PORTFOLIO_ITEMS}
              leftIcon={<Video className="h-4 w-4" />}
              onClick={() => portfolioInputRef.current?.click()}
            >
              {portfolioUploading ? 'Uploading…' : 'Upload video'}
            </Button>
          </div>
        </div>
      </div>

      {draft.portfolioItems.length > 0 ? (
        <div className="space-y-4">
          {viablePortfolioCount < MIN_PORTFOLIO_ITEMS && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Add at least {MIN_PORTFOLIO_ITEMS} valid portfolio videos to continue. Right now you
              have {viablePortfolioCount} valid video{viablePortfolioCount === 1 ? '' : 's'} ready.
            </div>
          )}

          <Tabs
            items={categoryTabItems}
            value={portfolioCategoryTab}
            onChange={(id) =>
              setPortfolioCategoryTab(id as (typeof PORTFOLIO_CATEGORIES)[number])
            }
            size="sm"
          />

          {filteredPortfolioEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-canvas p-4 text-sm text-muted">
              No videos in this category yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredPortfolioEntries.map(({ item, index }) => (
                <Card key={`${item.url}-${index}`} padding="sm" className="space-y-3">
                  <PreviewPortfolioCard item={item} />
                  <Input
                    value={item.caption}
                    onChange={(event) => {
                      const nextItems = [...draft.portfolioItems]
                      nextItems[index] = { ...item, caption: event.target.value }
                      onUpdate({ portfolioItems: nextItems })
                    }}
                    placeholder="Write a one-line description for this video"
                  />
                  <div>
                    <Label>Category</Label>
                    <Select
                      value={normalizePortfolioCategory(item.category)}
                      onChange={(event) => {
                        const nextItems = [...draft.portfolioItems]
                        nextItems[index] = {
                          ...item,
                          category: normalizePortfolioCategory(event.target.value),
                        }
                        onUpdate({ portfolioItems: nextItems })
                      }}
                      options={PORTFOLIO_CATEGORIES.filter((c) => c !== 'All').map((category) => ({
                        value: category,
                        label: category,
                      }))}
                    />
                  </div>
                  <p className="text-xs text-muted">
                    Tip: add what the video is about in plain language.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => onRemoveVideo(index)}
                  >
                    Remove video
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          compact
          icon={<Video className="h-6 w-6 text-ink" />}
          title="Your portfolio starts here"
          description={`Add at least ${MIN_PORTFOLIO_ITEMS} valid portfolio videos to continue. Upload your best product demos, UGC examples, or client work.`}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card padding="sm" className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Rate cards</p>
          {draft.rateCards.map((card, idx) => (
            <div key={`rate-${idx}`} className="grid gap-2">
              <Input
                value={card.rateName}
                onChange={(event) => {
                  const next = [...draft.rateCards]
                  next[idx] = { ...card, rateName: event.target.value }
                  onUpdate({ rateCards: next })
                }}
                placeholder={`Offer ${idx + 1} title (e.g. 1 video package)`}
              />
              <Input
                value={card.ratePrice}
                onChange={(event) => {
                  const next = [...draft.rateCards]
                  next[idx] = { ...card, ratePrice: event.target.value }
                  onUpdate({ rateCards: next })
                }}
                placeholder="Price (e.g. $350)"
              />
              <Input
                value={card.rateDesc}
                onChange={(event) => {
                  const next = [...draft.rateCards]
                  next[idx] = { ...card, rateDesc: event.target.value }
                  onUpdate({ rateCards: next })
                }}
                placeholder="What is included"
              />
            </div>
          ))}
        </Card>

        <Card padding="sm" className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Fun facts</p>
          {draft.funFacts.map((fact, idx) => (
            <Input
              key={`fact-${idx}`}
              value={fact}
              onChange={(event) => {
                const next = [...draft.funFacts]
                next[idx] = event.target.value
                onUpdate({ funFacts: next })
              }}
              placeholder={`Fun fact ${idx + 1}`}
            />
          ))}
        </Card>
      </div>
    </div>
  )
}
