'use client'

import { ChangeEvent, useRef } from 'react'
import { Upload } from 'lucide-react'
import { Avatar, Button, Input, Label } from '@/components/ui'
import type { OnboardingDraft, Role } from './types'

type HandleStatus = 'idle' | 'checking' | 'available' | 'taken'

type StepBasicInfoProps = {
  role: Role
  draft: OnboardingDraft
  creatorId: string | null
  normalizedHandle: string
  creatorHandle: string
  handleStatus: HandleStatus
  avatarUploading: boolean
  submitting: boolean
  onUpdate: (patch: Partial<OnboardingDraft>) => void
  onUploadAvatar: (event: ChangeEvent<HTMLInputElement>) => void
}

export function StepBasicInfo({
  role,
  draft,
  creatorId,
  normalizedHandle,
  creatorHandle,
  handleStatus,
  avatarUploading,
  submitting,
  onUpdate,
  onUploadAvatar,
}: StepBasicInfoProps) {
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const fullName = `${draft.firstName} ${draft.lastName}`.trim()

  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">Basic Info</p>
        <h2 className="font-display text-[clamp(28px,4.5vw,42px)] leading-none text-ink">
          Let&apos;s make this feel real.
        </h2>
        <p className="mt-3 text-sm text-muted">
          Add the basics brands will expect right away. We&apos;ll save them before you move on.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[150px_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-3">
          <Avatar
            src={draft.avatarUrl || undefined}
            name={fullName || draft.email || 'Otto User'}
            size="xl"
            ring={Boolean(draft.avatarUrl)}
            className="h-28 w-28 text-2xl"
          />

          {role === 'creator' && (
            <>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={onUploadAvatar}
                disabled={avatarUploading || submitting}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={avatarUploading}
                disabled={!creatorId || submitting}
                leftIcon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => avatarInputRef.current?.click()}
              >
                {avatarUploading ? 'Uploading…' : draft.avatarUrl ? 'Change photo' : 'Upload photo'}
              </Button>
            </>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label required htmlFor="onboarding-first-name">
              First name
            </Label>
            <Input
              id="onboarding-first-name"
              value={draft.firstName}
              onChange={(event) => onUpdate({ firstName: event.target.value })}
              placeholder="Ed"
            />
          </div>
          <div>
            <Label required htmlFor="onboarding-last-name">
              Last name
            </Label>
            <Input
              id="onboarding-last-name"
              value={draft.lastName}
              onChange={(event) => onUpdate({ lastName: event.target.value })}
              placeholder="Corner"
            />
          </div>
          <div className="sm:col-span-2">
            <Label required htmlFor="onboarding-email">
              Email
            </Label>
            <Input
              id="onboarding-email"
              type="email"
              value={draft.email}
              onChange={(event) => onUpdate({ email: event.target.value })}
              placeholder="you@company.com"
            />
          </div>
          {role === 'creator' && (
            <div className="sm:col-span-2">
              <Label required htmlFor="onboarding-handle">
                Profile handle
              </Label>
              <Input
                id="onboarding-handle"
                value={draft.handle}
                onChange={(event) =>
                  onUpdate({ handle: event.target.value.replace(/\s+/g, '') })
                }
                placeholder="your-handle"
                error={handleStatus === 'taken'}
              />
              <p className="mt-2 text-xs text-muted">
                Your public profile URL: ottougc.com/{creatorHandle}
              </p>
              {normalizedHandle ? (
                <p
                  className={`mt-1 text-xs font-medium ${
                    handleStatus === 'available'
                      ? 'text-emerald-700'
                      : handleStatus === 'taken'
                        ? 'text-rose-600'
                        : 'text-muted'
                  }`}
                >
                  {handleStatus === 'checking'
                    ? 'Checking handle availability...'
                    : handleStatus === 'available'
                      ? 'Handle is available.'
                      : handleStatus === 'taken'
                        ? 'Handle is taken, reserved, or invalid. Try another one.'
                        : ''}
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
