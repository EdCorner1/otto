'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Briefcase, CheckCircle2, Clock, ExternalLink } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  SkeletonCard,
} from '@/components/ui'
import { getDemoJobById } from '@/lib/demo-jobs'

type JobDetail = {
  id: string
  title: string
  description: string | null
  category?: string | null
  platforms: string[]
  deliverables: string[]
  budget_range: string | null
  timeline: string | null
  status: string
  created_at: string
  requirements?: string[]
  isDemo?: boolean
  brand: {
    company_name: string
    industry?: string
    website?: string
  }
}

export default function JobDetailPage() {
  const params = useParams<{ id: string }>()
  const jobId = params?.id || ''

  const [job, setJob] = React.useState<JobDetail | null>(null)
  const [hasApplied, setHasApplied] = React.useState(false)
  const [isOwner, setIsOwner] = React.useState(false)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    if (!jobId) return

    const demo = getDemoJobById(jobId)
    if (demo) {
      setJob({ ...demo, isDemo: true })
      setLoading(false)
      return
    }

    let cancelled = false
    fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, { cache: 'no-store' })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.job) return
        setJob(data.job)
        setHasApplied(Boolean(data.hasApplied))
        setIsOwner(Boolean(data.isOwner))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [jobId])

  if (loading) {
    return <SkeletonCard lines={6} />
  }

  if (!job) {
    return (
      <Card>
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="Brief not found"
          description="This campaign brief may have been closed or removed."
          action={
            <Link href="/jobs">
              <Button variant="outline">Back to briefs</Button>
            </Link>
          }
        />
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to briefs
      </Link>

      <Card>
        <CardContent className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-muted">{job.brand.company_name}</span>
                {job.brand.industry ? (
                  <Badge variant="outline" size="sm">
                    {job.brand.industry}
                  </Badge>
                ) : null}
                <Badge variant={job.status === 'open' ? 'success' : 'default'} size="sm">
                  {job.status}
                </Badge>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {job.title}
              </h1>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isOwner ? (
                <Link href={`/jobs/${job.id}/manage`}>
                  <Button>Manage applicants</Button>
                </Link>
              ) : job.isDemo ? (
                <Link href={`/jobs/${job.id}/apply`}>
                  <Button>Preview application</Button>
                </Link>
              ) : hasApplied ? (
                <Button variant="secondary" disabled leftIcon={<CheckCircle2 className="h-4 w-4" />}>
                  Applied
                </Button>
              ) : job.status === 'open' ? (
                <Link href={`/jobs/${job.id}/apply`}>
                  <Button>Apply to brief</Button>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-border bg-canvas p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Budget</p>
              <p className="mt-1 text-base font-bold text-ink">{job.budget_range || 'Negotiable'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Timeline</p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-base font-bold text-ink">
                <Clock className="h-4 w-4 text-muted" />
                {job.timeline || 'Flexible'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Platforms</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {job.platforms.map((p) => (
                  <Badge key={p} variant="outline" size="sm">
                    {p}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {job.description ? (
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-ink">About this brief</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-ink/90">
                {job.description}
              </p>
            </div>
          ) : null}

          {job.deliverables.length > 0 ? (
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-ink">Deliverables</h2>
              <ul className="space-y-1.5">
                {job.deliverables.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {job.requirements && job.requirements.length > 0 ? (
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-ink">Requirements</h2>
              <ul className="space-y-1.5">
                {job.requirements.map((req) => (
                  <li key={req} className="flex items-center gap-2 text-sm text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {job.brand.website ? (
            <CardHeader className="border-t border-border/70 pt-4">
              <CardTitle className="text-base">Brand website</CardTitle>
              <a
                href={job.brand.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink underline underline-offset-4"
              >
                {job.brand.website}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </CardHeader>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
