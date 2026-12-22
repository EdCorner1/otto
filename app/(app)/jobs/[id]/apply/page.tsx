'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FieldError,
  Input,
  Label,
  SkeletonCard,
  Textarea,
} from '@/components/ui'
import { getDemoJobById } from '@/lib/demo-jobs'

export default function ApplyToJobPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const jobId = params?.id || ''

  const [jobTitle, setJobTitle] = React.useState('')
  const [brandName, setBrandName] = React.useState('')
  const [isDemo, setIsDemo] = React.useState(false)
  const [loading, setLoading] = React.useState(true)

  const [pitchMessage, setPitchMessage] = React.useState('')
  const [proposedRate, setProposedRate] = React.useState('')
  const [availabilityDate, setAvailabilityDate] = React.useState('')
  const [portfolioLinks, setPortfolioLinks] = React.useState<string[]>([''])

  const [submitting, setSubmitting] = React.useState(false)
  const [submittedDemo, setSubmittedDemo] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!jobId) return
    const demo = getDemoJobById(jobId)
    if (demo) {
      setJobTitle(demo.title)
      setBrandName(demo.brand.company_name)
      setIsDemo(true)
      setLoading(false)
      return
    }

    let cancelled = false
    fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.job) return
        setJobTitle(data.job.title)
        setBrandName(data.job.brand?.company_name || 'Brand')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [jobId])

  const updateLink = (index: number, value: string) => {
    setPortfolioLinks((prev) => prev.map((item, i) => (i === index ? value : item)))
  }

  const addLink = () => {
    if (portfolioLinks.length < 5) setPortfolioLinks((prev) => [...prev, ''])
  }

  const removeLink = (index: number) => {
    setPortfolioLinks((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanLinks = portfolioLinks.map((l) => l.trim()).filter(Boolean)
    if (!pitchMessage.trim()) {
      setError('Please write a short pitch explaining your angle.')
      return
    }
    if (cleanLinks.length === 0) {
      setError('Add at least one relevant portfolio or video link.')
      return
    }

    if (isDemo) {
      setSubmittedDemo(true)
      return
    }

    setSubmitting(true)
    try {
      const rateNum = proposedRate.trim() ? Number(proposedRate) : null
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId,
          pitchMessage: pitchMessage.trim(),
          portfolioLinks: cleanLinks,
          proposedRate: rateNum && Number.isFinite(rateNum) ? rateNum : null,
          availabilityDate: availabilityDate.trim() || null,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json?.error || 'Could not submit application.')
      }

      router.push(`/jobs/${jobId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit application.')
      setSubmitting(false)
    }
  }

  if (loading) {
    return <SkeletonCard lines={6} />
  }

  if (submittedDemo) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="flex flex-col items-center py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-ink">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <h1 className="mt-4 font-display text-2xl font-bold text-ink">
              Sample pitch previewed
            </h1>
            <p className="mt-2 max-w-md text-sm text-muted">
              This is a sample marketplace brief. Apply to live brand briefs to send your pitch
              directly to hiring teams.
            </p>
            <div className="mt-6">
              <Link href="/jobs">
                <Button>Back to briefs</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href={`/jobs/${jobId}`}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to brief
      </Link>

      <div>
        <div className="flex items-center gap-2">
          <p className="section-label">Apply</p>
          {isDemo ? (
            <Badge variant="outline" size="sm">
              Sample brief
            </Badge>
          ) : null}
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {jobTitle || 'Apply to campaign brief'}
        </h1>
        {brandName ? <p className="mt-1 text-sm text-muted">For {brandName}</p> : null}
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Your pitch</CardTitle>
            <CardDescription>
              Share your creative angle, relevant examples, and proposed rate.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label htmlFor="pitch" required>
                Pitch message
              </Label>
              <Textarea
                id="pitch"
                rows={5}
                value={pitchMessage}
                onChange={(e) => setPitchMessage(e.target.value)}
                placeholder="Share your hook idea, filming setup, and why you are a great fit for this product..."
                required
              />
            </div>

            <div className="space-y-2">
              <Label required>Portfolio / sample video links</Label>
              {portfolioLinks.map((link, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    type="url"
                    value={link}
                    onChange={(e) => updateLink(idx, e.target.value)}
                    placeholder="https://ottougc.com/yourhandle or video URL"
                    required={idx === 0}
                  />
                  {portfolioLinks.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLink(idx)}
                      aria-label="Remove link"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              ))}
              {portfolioLinks.length < 5 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={addLink}
                >
                  Add another link
                </Button>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="rate" hint="USD (optional)">
                  Proposed rate
                </Label>
                <Input
                  id="rate"
                  type="number"
                  min={0}
                  value={proposedRate}
                  onChange={(e) => setProposedRate(e.target.value)}
                  placeholder="450"
                />
              </div>

              <div>
                <Label htmlFor="availability" hint="Optional">
                  Earliest delivery date
                </Label>
                <Input
                  id="availability"
                  type="date"
                  value={availabilityDate}
                  onChange={(e) => setAvailabilityDate(e.target.value)}
                />
              </div>
            </div>

            {error ? <FieldError message={error} /> : null}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Link href={`/jobs/${jobId}`}>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" loading={submitting}>
                Submit application
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
