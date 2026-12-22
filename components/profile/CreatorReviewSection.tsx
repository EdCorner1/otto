'use client'

import { labelPlatform } from './types'

type CreatorReviewSectionProps = {
  fullName: string
  handle: string
  mainPlatform: string
  followerRange: string
  incomeRange: string
  validPortfolioCount: number
  totalPortfolioCount: number
}

export function CreatorReviewSection({
  fullName,
  handle,
  mainPlatform,
  followerRange,
  incomeRange,
  validPortfolioCount,
  totalPortfolioCount,
}: CreatorReviewSectionProps) {
  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl text-ink">Review</h2>
      <div className="space-y-2 rounded-xl border border-border bg-canvas p-4 text-sm text-[#4f4f4f]">
        <p>
          <span className="font-semibold text-ink">Name:</span> {fullName || '—'}
        </p>
        <p>
          <span className="font-semibold text-ink">Handle:</span> @
          {handle.replace(/^@+/, '') || '—'}
        </p>
        <p>
          <span className="font-semibold text-ink">Main platform:</span>{' '}
          {labelPlatform(mainPlatform)}
        </p>
        <p>
          <span className="font-semibold text-ink">Followers:</span> {followerRange || 'Not set'}
        </p>
        <p>
          <span className="font-semibold text-ink">Income:</span> {incomeRange || 'Not set'}
        </p>
        <p>
          <span className="font-semibold text-ink">Portfolio videos:</span> {validPortfolioCount}{' '}
          valid / {totalPortfolioCount} total
        </p>
      </div>
      <p className="text-xs text-muted">This will save to your public creator profile.</p>
    </div>
  )
}
