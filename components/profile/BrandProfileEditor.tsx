'use client'

import Link from 'next/link'
import { Check } from 'lucide-react'
import { Badge, Button, Card, Input, Label, Textarea } from '@/components/ui'

type BrandProfileEditorProps = {
  brandId: string
  companyName: string
  companyDescription: string
  logoUrl: string
  industry: string
  websiteUrl: string
  saving: boolean
  saveSuccess: boolean
  hasUnsavedChanges: boolean
  statusMessage: string
  onChangeCompanyName: (value: string) => void
  onChangeCompanyDescription: (value: string) => void
  onChangeLogoUrl: (value: string) => void
  onChangeIndustry: (value: string) => void
  onChangeWebsiteUrl: (value: string) => void
  onSave: () => void
}

export function BrandProfileEditor({
  brandId,
  companyName,
  companyDescription,
  logoUrl,
  industry,
  websiteUrl,
  saving,
  saveSuccess,
  hasUnsavedChanges,
  statusMessage,
  onChangeCompanyName,
  onChangeCompanyDescription,
  onChangeLogoUrl,
  onChangeIndustry,
  onChangeWebsiteUrl,
  onSave,
}: BrandProfileEditorProps) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="section-label mb-1">Brand profile</p>
            <h1 className="font-display text-[clamp(28px,5vw,40px)] leading-none text-ink">
              Edit profile
            </h1>
          </div>
          <Link
            href={brandId ? `/brands/${brandId}` : '/brands'}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ink/30"
          >
            View public profile
          </Link>
        </div>

        <Card padding="lg" className="space-y-4">
          <div>
            <Label htmlFor="brand-name">Brand name</Label>
            <Input
              id="brand-name"
              value={companyName}
              onChange={(event) => onChangeCompanyName(event.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="brand-description">Company description</Label>
            <Textarea
              id="brand-description"
              value={companyDescription}
              onChange={(event) => onChangeCompanyDescription(event.target.value)}
              rows={5}
            />
          </div>

          <div>
            <Label htmlFor="brand-logo">Logo URL</Label>
            <Input
              id="brand-logo"
              value={logoUrl}
              onChange={(event) => onChangeLogoUrl(event.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="brand-industry">Industry</Label>
              <Input
                id="brand-industry"
                value={industry}
                onChange={(event) => onChangeIndustry(event.target.value)}
                placeholder="SaaS, AI tools, Fintech..."
              />
            </div>

            <div>
              <Label htmlFor="brand-website">Website URL</Label>
              <Input
                id="brand-website"
                value={websiteUrl}
                onChange={(event) => onChangeWebsiteUrl(event.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>
        </Card>

        {statusMessage && (
          <div
            className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${
              statusMessage.includes('updated')
                ? 'bg-accent text-ink'
                : 'border border-border bg-white text-muted'
            }`}
          >
            {statusMessage}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          {saveSuccess && (
            <Badge variant="success" size="md">
              <Check className="h-3.5 w-3.5" /> Saved
            </Badge>
          )}
          {hasUnsavedChanges && (
            <Button type="button" variant="primary" loading={saving} onClick={onSave}>
              {saving ? 'Saving changes...' : 'Save Changes'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
