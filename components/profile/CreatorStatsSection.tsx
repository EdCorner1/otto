'use client'

import { Input, Label, Select } from '@/components/ui'
import { FOLLOWER_RANGES, INCOME_RANGES } from './types'

type CreatorStatsSectionProps = {
  followerRange: string
  incomeRange: string
  nicheInput: string
  onChangeFollowerRange: (value: string) => void
  onChangeIncomeRange: (value: string) => void
  onChangeNicheInput: (value: string) => void
}

export function CreatorStatsSection({
  followerRange,
  incomeRange,
  nicheInput,
  onChangeFollowerRange,
  onChangeIncomeRange,
  onChangeNicheInput,
}: CreatorStatsSectionProps) {
  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl text-ink">Stats</h2>
      <div>
        <Label htmlFor="stats-follower-range">Follower count range</Label>
        <Select
          id="stats-follower-range"
          value={followerRange}
          onChange={(event) => onChangeFollowerRange(event.target.value)}
          placeholder="Select a range"
          options={FOLLOWER_RANGES.map((option) => ({ value: option, label: option }))}
        />
      </div>
      <div>
        <Label htmlFor="stats-income-range">Monthly UGC income range (optional)</Label>
        <Select
          id="stats-income-range"
          value={incomeRange}
          onChange={(event) => onChangeIncomeRange(event.target.value)}
          placeholder="Select a range"
          options={INCOME_RANGES.map((option) => ({ value: option, label: option }))}
        />
      </div>
      <div>
        <Label htmlFor="stats-niches" hint="Comma-separated">
          Niche tags
        </Label>
        <Input
          id="stats-niches"
          value={nicheInput}
          onChange={(event) => onChangeNicheInput(event.target.value)}
          placeholder="AI tools, SaaS, productivity"
        />
      </div>
    </div>
  )
}
