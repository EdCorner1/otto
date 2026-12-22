'use client'

import { ChangeEvent, useRef } from 'react'
import { Upload, X } from 'lucide-react'
import { Avatar, Button, Input, Label, Select, Textarea, cn } from '@/components/ui'
import {
  BACKGROUND_STYLES,
  MAIN_PLATFORMS,
  VIDEO_ACCEPT,
  labelPlatform,
  type BackgroundStyle,
  type RateCardDraft,
} from './types'

type CreatorBasicInfoSectionProps = {
  fullName: string
  handle: string
  bio: string
  avatarUrl: string
  mainPlatform: string
  introVideoUrl: string
  backgroundStyle: BackgroundStyle
  bookingUrl: string
  rateCards: RateCardDraft[]
  funFacts: string[]
  avatarUploading: boolean
  introVideoUploading: boolean
  introVideoUploadProgress: number
  saving: boolean
  hasUnsavedChanges: boolean
  onChangeFullName: (value: string) => void
  onChangeHandle: (value: string) => void
  onChangeBio: (value: string) => void
  onChangeMainPlatform: (value: string) => void
  onChangeBackgroundStyle: (value: BackgroundStyle) => void
  onChangeBookingUrl: (value: string) => void
  onChangeRateCards: (next: RateCardDraft[]) => void
  onChangeFunFacts: (next: string[]) => void
  onRemoveAvatar: () => void
  onRemoveIntroVideo: () => void
  onUploadAvatar: (event: ChangeEvent<HTMLInputElement>) => void
  onUploadIntroVideo: (event: ChangeEvent<HTMLInputElement>) => void
}

export function CreatorBasicInfoSection({
  fullName,
  handle,
  bio,
  avatarUrl,
  mainPlatform,
  introVideoUrl,
  backgroundStyle,
  bookingUrl,
  rateCards,
  funFacts,
  avatarUploading,
  introVideoUploading,
  introVideoUploadProgress,
  saving,
  hasUnsavedChanges,
  onChangeFullName,
  onChangeHandle,
  onChangeBio,
  onChangeMainPlatform,
  onChangeBackgroundStyle,
  onChangeBookingUrl,
  onChangeRateCards,
  onChangeFunFacts,
  onRemoveAvatar,
  onRemoveIntroVideo,
  onUploadAvatar,
  onUploadIntroVideo,
}: CreatorBasicInfoSectionProps) {
  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const introVideoInputRef = useRef<HTMLInputElement | null>(null)

  return (
    <div className="space-y-5">
      <h2 className="font-display text-2xl text-ink">Basic info</h2>

      <div className="rounded-2xl border border-border bg-canvas p-4">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            src={avatarUrl || undefined}
            name={fullName || handle || 'Creator'}
            size="xl"
            ring={Boolean(avatarUrl)}
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">Profile photo</p>
            <p className="mt-1 text-xs text-muted">
              Upload a square image. JPG, PNG, WebP, GIF, or AVIF up to 5MB.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={onUploadAvatar}
                disabled={avatarUploading || saving}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={avatarUploading}
                disabled={saving}
                leftIcon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => avatarInputRef.current?.click()}
              >
                {avatarUploading ? 'Uploading…' : avatarUrl ? 'Change photo' : 'Upload photo'}
              </Button>
              {avatarUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={avatarUploading || saving}
                  onClick={onRemoveAvatar}
                >
                  Remove
                </Button>
              )}
            </div>
            {hasUnsavedChanges && (
              <p className="mt-2 text-xs font-medium text-muted">
                You have unsaved profile changes.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-canvas p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Intro video</p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted">
              Optional. This appears in the hero of your public portfolio if added.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={introVideoInputRef}
              type="file"
              accept={VIDEO_ACCEPT}
              className="hidden"
              onChange={onUploadIntroVideo}
              disabled={introVideoUploading || saving}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={introVideoUploading}
              disabled={saving}
              leftIcon={<Upload className="h-3.5 w-3.5" />}
              onClick={() => introVideoInputRef.current?.click()}
            >
              {introVideoUploading
                ? 'Uploading…'
                : introVideoUrl
                  ? 'Replace video'
                  : 'Add intro video'}
            </Button>
            {introVideoUrl && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={introVideoUploading || saving}
                leftIcon={<X className="h-3.5 w-3.5" />}
                onClick={onRemoveIntroVideo}
              >
                Remove
              </Button>
            )}
          </div>
        </div>

        {introVideoUploading && (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-sm font-medium text-ink">
              <span>Uploading intro video</span>
              <span>{introVideoUploadProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#ecece7]">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${introVideoUploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {introVideoUrl && !introVideoUploading && (
          <video
            src={introVideoUrl}
            controls
            playsInline
            className="mt-4 aspect-video w-full max-w-md rounded-2xl bg-black object-cover"
          />
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-canvas p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Public page background</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Choose the backdrop for your public creator page.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {BACKGROUND_STYLES.map((option) => {
            const active = backgroundStyle === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChangeBackgroundStyle(option.id)}
                className={cn(
                  'rounded-2xl border bg-white p-3 text-left transition',
                  active
                    ? 'border-accent shadow-accent'
                    : 'border-border hover:border-ink/30'
                )}
              >
                <div
                  className={`h-20 rounded-xl border border-border ${option.previewClass}`}
                  style={option.previewStyle}
                />
                <p className="mt-3 text-sm font-semibold text-ink">{option.label}</p>
                <p className="mt-1 text-xs leading-5 text-muted">{option.description}</p>
              </button>
            )
          })}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-canvas p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Booking / Calendly link</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Add a booking link so brands can schedule a call directly. Leave blank to show an
            inquiry form instead.
          </p>
        </div>
        <Input
          type="url"
          value={bookingUrl}
          onChange={(event) => onChangeBookingUrl(event.target.value)}
          placeholder="https://calendly.com/yourname or https://cal.com/..."
        />
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-canvas p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Rate cards</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Add your service packages. Brands see these when evaluating you.
          </p>
        </div>
        <div className="space-y-2">
          {rateCards.map((card, i) => (
            <div key={i} className="flex flex-wrap gap-2 rounded-xl border border-border bg-white p-3">
              <Input
                value={card.rateName}
                onChange={(e) => {
                  const updated = [...rateCards]
                  updated[i] = { ...updated[i], rateName: e.target.value }
                  onChangeRateCards(updated)
                }}
                placeholder="Package name"
                className="flex-1"
              />
              <Input
                value={card.ratePrice}
                onChange={(e) => {
                  const updated = [...rateCards]
                  updated[i] = { ...updated[i], ratePrice: e.target.value }
                  onChangeRateCards(updated)
                }}
                placeholder="$500"
                className="w-28"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove package"
                onClick={() => onChangeRateCards(rateCards.filter((_, j) => j !== i))}
              >
                <X className="h-4 w-4 text-rose-600" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            fullWidth
            onClick={() =>
              onChangeRateCards([...rateCards, { rateName: '', ratePrice: '', rateDesc: '' }])
            }
          >
            + Add package
          </Button>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-canvas p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Fun facts</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Short facts about you — helps brands get a feel for who they&apos;re hiring.
          </p>
        </div>
        <div className="space-y-2">
          {funFacts.map((fact, i) => (
            <div key={i} className="flex gap-2">
              <Input
                value={fact}
                onChange={(e) => {
                  const updated = [...funFacts]
                  updated[i] = e.target.value
                  onChangeFunFacts(updated)
                }}
                placeholder="I've worked with 12 DTC brands in the health space"
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove fun fact"
                onClick={() => onChangeFunFacts(funFacts.filter((_, j) => j !== i))}
              >
                <X className="h-4 w-4 text-rose-600" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            fullWidth
            onClick={() => onChangeFunFacts([...funFacts, ''])}
          >
            + Add a fun fact
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label required htmlFor="edit-full-name">
            Full name
          </Label>
          <Input
            id="edit-full-name"
            value={fullName}
            onChange={(event) => onChangeFullName(event.target.value)}
          />
        </div>
        <div>
          <Label required htmlFor="edit-handle">
            Handle
          </Label>
          <Input
            id="edit-handle"
            value={handle}
            onChange={(event) => onChangeHandle(event.target.value)}
            placeholder="@yourhandle"
          />
        </div>
      </div>

      <div>
        <Label required htmlFor="edit-bio">
          Bio
        </Label>
        <Textarea
          id="edit-bio"
          value={bio}
          onChange={(event) => onChangeBio(event.target.value)}
          rows={4}
        />
      </div>

      <div>
        <Label required htmlFor="edit-main-platform">
          Main platform
        </Label>
        <Select
          id="edit-main-platform"
          value={mainPlatform}
          onChange={(event) => onChangeMainPlatform(event.target.value)}
          options={MAIN_PLATFORMS.map((platform) => ({
            value: platform,
            label: labelPlatform(platform),
          }))}
        />
      </div>
    </div>
  )
}
