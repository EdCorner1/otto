'use client'

import * as React from 'react'
import Link from 'next/link'
import { Briefcase, Clock, FileText, Plus, Search } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  SkeletonCard,
  Tabs,
} from '@/components/ui'
import { DEMO_JOBS } from '@/lib/demo-jobs'

type JobItem = {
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
  application_count?: number
  isDemo?: boolean
  brand: {
    company_name: string
    industry?: string
  }
}

const PLATFORMS = ['All', 'TikTok', 'Instagram Reels', 'YouTube Shorts', 'YouTube', 'LinkedIn']

export default function JobsPage() {
  const [role, setRole] = React.useState<'brand' | 'creator' | null>(null)
  const [tab, setTab] = React.useState<'open' | 'mine'>('open')
  const [openJobs, setOpenJobs] = React.useState<JobItem[]>([])
  const [myJobs, setMyJobs] = React.useState<JobItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState('')
  const [platform, setPlatform] = React.useState('All')

  React.useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const res = await fetch('/api/jobs', { cache: 'no-store' })
        const data = await res.json().catch(() => ({}))
        if (cancelled) return

        const userRole = data?.role === 'brand' ? 'brand' : data?.role === 'creator' ? 'creator' : null
        setRole(userRole)

        const realJobs: JobItem[] = Array.isArray(data?.jobs) ? data.jobs : []
        const demoItems: JobItem[] = DEMO_JOBS.map((d) => ({
          id: d.id,
          title: d.title,
          description: d.description,
          platforms: d.platforms,
          deliverables: d.deliverables,
          budget_range: d.budget_range,
          timeline: d.timeline,
          status: d.status,
          created_at: d.created_at,
          isDemo: true,
          brand: d.brand,
        }))

        setOpenJobs(realJobs.length > 0 ? [...realJobs, ...demoItems] : demoItems)

        if (userRole === 'brand') {
          setTab('mine')
          const mineRes = await fetch('/api/jobs?scope=mine', { cache: 'no-store' })
          const mineData = await mineRes.json().catch(() => ({}))
          if (!cancelled && Array.isArray(mineData?.jobs)) {
            setMyJobs(mineData.jobs)
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  const sourceList = tab === 'mine' ? myJobs : openJobs
  const filtered = sourceList.filter((job) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      job.title.toLowerCase().includes(q) ||
      (job.description || '').toLowerCase().includes(q) ||
      job.brand.company_name.toLowerCase().includes(q)
    const matchesPlatform =
      platform === 'All' ||
      job.platforms.some((p) => p.toLowerCase().includes(platform.toLowerCase()))
    return matchesSearch && matchesPlatform
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label">Marketplace</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            Campaign briefs
          </h1>
          <p className="mt-1 text-sm text-muted">
            {role === 'brand'
              ? 'Post briefs, review creator applications, and manage active campaigns.'
              : 'Browse paid UGC opportunities from tech and consumer brands.'}
          </p>
        </div>

        {role === 'brand' ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/jobs/templates">
              <Button variant="outline" leftIcon={<FileText className="h-4 w-4" />}>
                Templates
              </Button>
            </Link>
            <Link href="/jobs/new">
              <Button leftIcon={<Plus className="h-4 w-4" />}>Post a brief</Button>
            </Link>
          </div>
        ) : null}
      </div>

      {/* Role Tabs */}
      {role === 'brand' ? (
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as 'open' | 'mine')}
          items={[
            { id: 'mine', label: 'My briefs', count: myJobs.length },
            { id: 'open', label: 'Marketplace board', count: openJobs.length },
          ]}
        />
      ) : null}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search briefs, brands, topics..."
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                platform === p
                  ? 'bg-ink text-canvas'
                  : 'border border-border bg-surface text-muted hover:text-ink'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Job Cards */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="h-6 w-6" />}
            title={tab === 'mine' ? 'No briefs posted yet' : 'No matching briefs'}
            description={
              tab === 'mine'
                ? 'Create your first campaign brief or start from a template.'
                : 'Try adjusting your search or platform filter.'
            }
            action={
              tab === 'mine' ? (
                <Link href="/jobs/new">
                  <Button>Post a brief</Button>
                </Link>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('')
                    setPlatform('All')
                  }}
                >
                  Reset filters
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((job) => {
            const href = tab === 'mine' ? `/jobs/${job.id}/manage` : `/jobs/${job.id}`
            return (
              <Link key={job.id} href={href} className="block group">
                <Card hoverable className="h-full flex flex-col justify-between">
                  <CardContent className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-muted">
                          {job.brand.company_name}
                          {job.brand.industry ? ` · ${job.brand.industry}` : ''}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-bold text-ink group-hover:underline">
                          {job.title}
                        </h2>
                      </div>
                      {job.budget_range ? (
                        <Badge variant="accent" size="sm" className="shrink-0">
                          {job.budget_range}
                        </Badge>
                      ) : null}
                    </div>

                    {job.description ? (
                      <p className="line-clamp-2 text-sm text-muted">{job.description}</p>
                    ) : null}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {job.platforms.map((plat) => (
                        <Badge key={plat} variant="outline" size="sm">
                          {plat}
                        </Badge>
                      ))}
                      {job.isDemo ? (
                        <Badge variant="default" size="sm">
                          Sample brief
                        </Badge>
                      ) : null}
                    </div>
                  </CardContent>

                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      {job.timeline || 'Flexible timeline'}
                    </span>
                    {tab === 'mine' ? (
                      <span className="font-semibold text-ink">
                        {job.application_count ?? 0} application
                        {job.application_count === 1 ? '' : 's'} →
                      </span>
                    ) : (
                      <span className="font-semibold text-ink">View brief →</span>
                    )}
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
