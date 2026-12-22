'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, FileText } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
  Select,
  SkeletonCard,
  Textarea,
} from '@/components/ui'

const PLATFORM_OPTIONS = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'YouTube', 'LinkedIn']

const TEMPLATE_PRESETS: Record<
  string,
  {
    title: string
    jobType: string
    description: string
    platforms: string[]
    contentFormat: string
    numberOfPosts: string
    budgetRange: string
    deadline: string
  }
> = {
  testimonial: {
    title: 'Authentic Product Testimonial — 3 Vertical UGC Videos',
    jobType: 'Product Testimonial',
    description:
      'We are looking for creators who can film 3 natural, handheld testimonial videos showing how our product solves a real everyday workflow problem. Start with a strong 2-second hook, show the product in real use, and finish with an honest takeaway.',
    platforms: ['TikTok', 'Instagram Reels'],
    contentFormat: 'Vertical 9:16 video (30-45s)',
    numberOfPosts: '3',
    budgetRange: '$400–$700',
    deadline: 'Within 1 week',
  },
  unboxing: {
    title: 'Product Unboxing & First Impressions — 2 Short-Form Videos',
    jobType: 'Unboxing & Setup',
    description:
      'Create a clean unboxing and first-setup video highlighting packaging, build quality, and first-time setup speed. Keep lighting bright and audio crisp so we can run these as paid social ads and organic clips.',
    platforms: ['TikTok', 'YouTube Shorts'],
    contentFormat: 'Vertical 9:16 video (45-60s)',
    numberOfPosts: '2',
    budgetRange: '$350–$600',
    deadline: 'Within 2 weeks',
  },
  demo: {
    title: 'SaaS / AI App Walkthrough — "How I Save 5 Hours a Week"',
    jobType: 'App Demo / Walkthrough',
    description:
      'Film a relatable screen-recording + face-cam walkthrough showing a real use case of our app from start to finish. Show the before/after productivity result and keep the tone conversational, never corporate.',
    platforms: ['TikTok', 'LinkedIn', 'YouTube Shorts'],
    contentFormat: 'Screen recording + talking head (45-60s)',
    numberOfPosts: '2',
    budgetRange: '$500–$900',
    deadline: 'Within 2 weeks',
  },
}

function NewJobForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const templateKey = searchParams?.get('template') || ''
  const invitedCreatorId = searchParams?.get('creator') || ''
  const preset = TEMPLATE_PRESETS[templateKey]

  const [title, setTitle] = React.useState(preset?.title || '')
  const [jobType, setJobType] = React.useState(preset?.jobType || 'Product Testimonial')
  const [description, setDescription] = React.useState(preset?.description || '')
  const [targetPlatforms, setTargetPlatforms] = React.useState<string[]>(
    preset?.platforms || ['TikTok', 'Instagram Reels']
  )
  const [audienceRequirement, setAudienceRequirement] = React.useState('Tech & productivity enthusiasts')
  const [contentFormat, setContentFormat] = React.useState(
    preset?.contentFormat || 'Vertical 9:16 video (30-45s)'
  )
  const [numberOfPosts, setNumberOfPosts] = React.useState(preset?.numberOfPosts || '2')
  const [ugcRightsNeeded, setUgcRightsNeeded] = React.useState<'yes' | 'no'>('yes')
  const [budgetRange, setBudgetRange] = React.useState(preset?.budgetRange || '$300–$600')
  const [payType, setPayType] = React.useState('Fixed project fee')
  const [deadline, setDeadline] = React.useState(preset?.deadline || 'Within 2 weeks')

  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const togglePlatform = (plat: string) => {
    setTargetPlatforms((prev) =>
      prev.includes(plat) ? prev.filter((p) => p !== plat) : [...prev, plat]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          jobType,
          targetPlatforms,
          audienceRequirement,
          contentFormat,
          numberOfPosts,
          ugcRightsNeeded,
          budgetRange,
          payType,
          deadline,
          invitedCreatorId: invitedCreatorId || null,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json?.error || 'Could not publish brief.')
      }

      if (json.invitedDealId) {
        router.push(`/deals/${json.invitedDealId}`)
      } else {
        router.push(`/jobs/${json.id}/manage`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish brief.')
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to briefs
        </Link>
        <Link href="/jobs/templates">
          <Button variant="ghost" size="sm" leftIcon={<FileText className="h-4 w-4" />}>
            Browse templates
          </Button>
        </Link>
      </div>

      <div>
        <p className="section-label">New campaign</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
          Post a UGC brief
        </h1>
        <p className="mt-1 text-sm text-muted">
          Share clear deliverables, platforms, and budget so the right creators can pitch fast.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Brief basics</CardTitle>
            <CardDescription>Give creators a clear summary of the campaign.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="title" required>
                Campaign title
              </Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Raycon Earbuds — 3 Authentic TikTok Testimonials"
                required
              />
            </div>

            <div>
              <Label htmlFor="jobType" required>
                Campaign type
              </Label>
              <Select
                id="jobType"
                value={jobType}
                onChange={(e) => setJobType(e.target.value)}
                options={[
                  { value: 'Product Testimonial', label: 'Product Testimonial' },
                  { value: 'Unboxing & Setup', label: 'Unboxing & Setup' },
                  { value: 'App Demo / Walkthrough', label: 'App Demo / Walkthrough' },
                  { value: 'Day-in-the-Life', label: 'Day-in-the-Life' },
                  { value: 'Paid Ad Creative', label: 'Paid Ad Creative' },
                ]}
              />
            </div>

            <div>
              <Label htmlFor="description" required hint={`${description.trim().length}/80 min chars`}>
                Brief description
              </Label>
              <Textarea
                id="description"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the product, key talking points, tone, hooks, and what great looks like..."
                required
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Deliverables & platforms</CardTitle>
            <CardDescription>Specify where the content will run and what you need.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label required>Target platforms</Label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {PLATFORM_OPTIONS.map((plat) => {
                  const active = targetPlatforms.includes(plat)
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => togglePlatform(plat)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-ink text-canvas'
                          : 'border border-border bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {plat}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="contentFormat" required>
                  Content format
                </Label>
                <Input
                  id="contentFormat"
                  value={contentFormat}
                  onChange={(e) => setContentFormat(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="numberOfPosts" required>
                  Number of videos / posts
                </Label>
                <Input
                  id="numberOfPosts"
                  type="number"
                  min={1}
                  max={20}
                  value={numberOfPosts}
                  onChange={(e) => setNumberOfPosts(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="audienceRequirement" required>
                  Target audience / niche
                </Label>
                <Input
                  id="audienceRequirement"
                  value={audienceRequirement}
                  onChange={(e) => setAudienceRequirement(e.target.value)}
                  required
                />
              </div>

              <div>
                <Label htmlFor="ugcRightsNeeded" required>
                  Paid usage / UGC rights needed?
                </Label>
                <Select
                  id="ugcRightsNeeded"
                  value={ugcRightsNeeded}
                  onChange={(e) => setUgcRightsNeeded(e.target.value as 'yes' | 'no')}
                  options={[
                    { value: 'yes', label: 'Yes — paid ad usage rights included' },
                    { value: 'no', label: 'No — organic posting only' },
                  ]}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Budget & timeline</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="budgetRange" required>
                Budget range
              </Label>
              <Input
                id="budgetRange"
                value={budgetRange}
                onChange={(e) => setBudgetRange(e.target.value)}
                placeholder="$300–$600"
                required
              />
            </div>

            <div>
              <Label htmlFor="payType" required>
                Pay structure
              </Label>
              <Select
                id="payType"
                value={payType}
                onChange={(e) => setPayType(e.target.value)}
                options={[
                  { value: 'Fixed project fee', label: 'Fixed project fee' },
                  { value: 'Per video', label: 'Per video' },
                  { value: 'Monthly retainer', label: 'Monthly retainer' },
                ]}
              />
            </div>

            <div>
              <Label htmlFor="deadline" required>
                Delivery timeline
              </Label>
              <Select
                id="deadline"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                options={[
                  { value: 'Within 1 week', label: 'Within 1 week' },
                  { value: 'Within 2 weeks', label: 'Within 2 weeks' },
                  { value: 'Within 1 month', label: 'Within 1 month' },
                  { value: 'Flexible', label: 'Flexible' },
                ]}
              />
            </div>
          </CardContent>
        </Card>

        {error ? <FieldError message={error} /> : null}

        <div className="flex items-center justify-end gap-3">
          <Link href="/jobs">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={submitting}>
            Publish brief
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function NewJobPage() {
  return (
    <React.Suspense fallback={<SkeletonCard lines={6} />}>
      <NewJobForm />
    </React.Suspense>
  )
}
