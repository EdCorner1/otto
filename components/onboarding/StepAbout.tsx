'use client'

import { Input, Label, Select, Textarea, cn } from '@/components/ui'
import {
  FOLLOWER_RANGES,
  MAIN_PLATFORMS,
  MAX_BIO_LENGTH,
  NICHE_OPTIONS,
  type OnboardingDraft,
  type Role,
} from './types'

type StepAboutProps = {
  role: Role
  draft: OnboardingDraft
  onUpdate: (patch: Partial<OnboardingDraft>) => void
}

export function StepAbout({ role, draft, onUpdate }: StepAboutProps) {
  if (role === 'brand') {
    return (
      <div className="space-y-8">
        <div>
          <p className="section-label mb-2">About Your Brand</p>
          <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
            Give Otto the context it needs.
          </h2>
          <p className="mt-3 text-sm text-muted">
            We&apos;ll use this to shape your dashboard and tee you up to post your first brief
            faster.
          </p>
        </div>

        <div className="grid gap-4">
          <div>
            <Label required htmlFor="onboarding-company-name">
              Company name
            </Label>
            <Input
              id="onboarding-company-name"
              value={draft.companyName}
              onChange={(event) => onUpdate({ companyName: event.target.value })}
              placeholder="Otto"
            />
          </div>
          <div>
            <Label required htmlFor="onboarding-company-description">
              What do you do?
            </Label>
            <Textarea
              id="onboarding-company-description"
              value={draft.companyDescription}
              onChange={(event) => onUpdate({ companyDescription: event.target.value })}
              rows={5}
              placeholder="We help brands hire practical UGC creators for AI, SaaS, and tech products."
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="onboarding-industry">Industry</Label>
              <Input
                id="onboarding-industry"
                value={draft.industry}
                onChange={(event) => onUpdate({ industry: event.target.value })}
                placeholder="AI / SaaS"
              />
            </div>
            <div>
              <Label htmlFor="onboarding-website">Website</Label>
              <Input
                id="onboarding-website"
                value={draft.website}
                onChange={(event) => onUpdate({ website: event.target.value })}
                placeholder="https://ottougc.com"
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">About You</p>
        <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
          Give brands a quick read on you.
        </h2>
        <p className="mt-3 text-sm text-muted">
          This is the part that helps Otto route better fits and makes your profile feel sharp from
          day one.
        </p>
      </div>

      <div>
        <Label
          required
          htmlFor="onboarding-bio"
          hint={`${draft.bio.length}/${MAX_BIO_LENGTH}`}
        >
          Bio
        </Label>
        <Textarea
          id="onboarding-bio"
          value={draft.bio}
          maxLength={MAX_BIO_LENGTH}
          onChange={(event) => onUpdate({ bio: event.target.value })}
          rows={5}
          placeholder="I create sharp, useful content about AI tools, apps, and workflows that actually save time."
        />
      </div>

      <div>
        <Label required>Niche tags</Label>
        <div className="mt-1 flex flex-wrap gap-2.5">
          {NICHE_OPTIONS.map((tag) => {
            const active = draft.nicheTags.includes(tag)
            return (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  onUpdate({
                    nicheTags: active
                      ? draft.nicheTags.filter((entry) => entry !== tag)
                      : [...draft.nicheTags, tag].slice(0, 10),
                  })
                }
                className={cn(
                  'rounded-full border px-4 py-2 text-sm font-medium transition',
                  active
                    ? 'border-accent bg-accent text-ink'
                    : 'border-border bg-white text-[#4f4f4f] hover:border-ink/30'
                )}
              >
                {tag}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label required htmlFor="onboarding-main-platform">
            Main platform
          </Label>
          <Select
            id="onboarding-main-platform"
            value={draft.mainPlatform}
            onChange={(event) => onUpdate({ mainPlatform: event.target.value })}
            options={MAIN_PLATFORMS.map((platform) => ({ value: platform, label: platform }))}
          />
        </div>
        <div>
          <Label required htmlFor="onboarding-follower-range">
            Follower count range
          </Label>
          <Select
            id="onboarding-follower-range"
            value={draft.followerRange}
            onChange={(event) => onUpdate({ followerRange: event.target.value })}
            placeholder="Select range"
            options={FOLLOWER_RANGES.map((range) => ({ value: range, label: range }))}
          />
        </div>
      </div>
    </div>
  )
}
