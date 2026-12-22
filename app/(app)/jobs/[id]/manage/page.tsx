'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Check, ExternalLink, Users, X } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  SkeletonCard,
} from '@/components/ui'

type ApplicantItem = {
  id: string
  job_id: string
  creator_id: string
  message: string | null
  proposed_rate: number | null
  status: string
  created_at: string
  creator: {
    id: string
    display_name: string
    handle: string | null
    avatar_url: string | null
    headline: string | null
  }
}

type ManagedJob = {
  id: string
  title: string
  status: string
  budget_range: string | null
  timeline: string | null
}

export default function ManageJobPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const jobId = params?.id || ''

  const [job, setJob] = React.useState<ManagedJob | null>(null)
  const [apps, setApps] = React.useState<ApplicantItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [statusBusy, setStatusBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const loadData = React.useCallback(async () => {
    if (!jobId) return
    try {
      const res = await fetch(`/api/applications?job_id=${encodeURIComponent(jobId)}`, {
        cache: 'no-store',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Could not load applications.')
      setJob(json.job || null)
      setApps(Array.isArray(json.applications) ? json.applications : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load applications.')
    } finally {
      setLoading(false)
    }
  }, [jobId])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleDecision = async (applicationId: string, action: 'accept' | 'reject') => {
    setBusyId(applicationId)
    setError(null)
    try {
      const res = await fetch('/api/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, action }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Action failed.')

      if (action === 'accept' && json.dealId) {
        router.push(`/deals/${json.dealId}`)
        return
      }
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusyId(null)
    }
  }

  const updateJobStatus = async (status: 'open' | 'closed') => {
    if (!job) return
    setStatusBusy(true)
    try {
      const res = await fetch('/api/jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: job.id, status }),
      })
      if (res.ok) {
        setJob((prev) => (prev ? { ...prev, status } : prev))
      }
    } finally {
      setStatusBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={4} />
      </div>
    )
  }

  if (!job) {
    return (
      <Card>
        <EmptyState
          title="Brief not found"
          description={error || 'You may not have permission to manage this brief.'}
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
    <div className="space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to briefs
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <p className="section-label">Manage brief</p>
            <Badge variant={job.status === 'open' ? 'success' : 'default'} size="sm">
              {job.status}
            </Badge>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {job.title}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {apps.length} applicant{apps.length === 1 ? '' : 's'}
            {job.budget_range ? ` · ${job.budget_range}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/jobs/${job.id}`}>
            <Button variant="outline" size="sm">
              View public brief
            </Button>
          </Link>
          {job.status === 'open' ? (
            <Button
              variant="secondary"
              size="sm"
              loading={statusBusy}
              onClick={() => updateJobStatus('closed')}
            >
              Close brief
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              loading={statusBusy}
              onClick={() => updateJobStatus('open')}
            >
              Reopen brief
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {apps.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No applications yet"
            description="Creators who pitch on this brief will appear here so you can accept and launch a deal room."
            action={
              <Link href="/explore">
                <Button variant="outline">Browse creators</Button>
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <Card key={app.id}>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Avatar src={app.creator.avatar_url} name={app.creator.display_name} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-lg font-bold text-ink">
                          {app.creator.display_name}
                        </p>
                        <Badge
                          variant={
                            app.status === 'accepted'
                              ? 'success'
                              : app.status === 'rejected'
                                ? 'danger'
                                : 'warning'
                          }
                          size="sm"
                        >
                          {app.status}
                        </Badge>
                        {app.proposed_rate ? (
                          <Badge variant="accent" size="sm">
                            ${app.proposed_rate}
                          </Badge>
                        ) : null}
                      </div>
                      {app.creator.headline ? (
                        <p className="mt-0.5 text-xs text-muted">{app.creator.headline}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {app.creator.handle ? (
                      <Link href={`/${app.creator.handle}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          Portfolio
                        </Button>
                      </Link>
                    ) : null}
                    {app.status === 'pending' ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          loading={busyId === app.id}
                          leftIcon={<X className="h-4 w-4" />}
                          onClick={() => handleDecision(app.id, 'reject')}
                        >
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          loading={busyId === app.id}
                          leftIcon={<Check className="h-4 w-4" />}
                          onClick={() => handleDecision(app.id, 'accept')}
                        >
                          Accept & open deal
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>

                {app.message ? (
                  <div className="rounded-xl border border-border/70 bg-canvas p-4">
                    <p className="whitespace-pre-line text-sm text-ink/90">{app.message}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
