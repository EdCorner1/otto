'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ArrowRight, Briefcase, Calendar, ExternalLink, Globe } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Skeleton,
  SkeletonCard,
} from '@/components/ui'

type ActiveBrief = {
  id: string
  title: string
  budget_range: string | null
  deadline: string | null
  platforms: string[] | null
  status: string
}

type BrandProfile = {
  id: string
  company_name: string | null
  logo_url: string | null
  bio: string | null
  industry: string | null
  website: string | null
  active_briefs: ActiveBrief[]
}

export default function BrandProfilePage() {
  const params = useParams()
  const brandId = params.id as string
  const [brand, setBrand] = useState<BrandProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const response = await fetch(`/api/brands/${brandId}`, {
          cache: 'no-store',
          credentials: 'include',
        })

        if (!response.ok) {
          if (!cancelled) {
            if (response.status === 404) setNotFound(true)
            setLoading(false)
          }
          return
        }

        const data = (await response.json()) as BrandProfile
        if (!cancelled) {
          setBrand(data)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setNotFound(true)
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [brandId])

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-5">
        <Skeleton className="h-5 w-28" />
        <SkeletonCard hasAvatar lines={3} />
        <SkeletonCard lines={3} />
      </div>
    )
  }

  if (notFound || !brand) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <EmptyState
          icon={<Briefcase className="h-6 w-6 text-ink" />}
          title="Brand not found"
          description="This profile doesn't exist or has been removed."
          action={
            <Link href="/brands">
              <Button variant="primary">Browse brands</Button>
            </Link>
          }
        />
      </div>
    )
  }

  const brandName = brand.company_name || 'Unnamed brand'
  const activeBriefs = brand.active_briefs || []

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link
          href="/brands"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to brands
        </Link>
      </div>

      <Card padding="lg" className="mb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Avatar src={brand.logo_url} name={brandName} size="xl" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {brandName}
                </h1>
                {brand.industry ? (
                  <div className="mt-2">
                    <Badge variant="accent" size="sm">
                      {brand.industry}
                    </Badge>
                  </div>
                ) : null}
              </div>

              {brand.website ? (
                <a href={brand.website} target="_blank" rel="noopener noreferrer">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Globe className="h-3.5 w-3.5" />}
                    rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                  >
                    Website
                  </Button>
                </a>
              ) : null}
            </div>

            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted">
              {brand.bio || 'No company description added yet.'}
            </p>
          </div>
        </div>
      </Card>

      <Card padding="lg">
        <CardHeader
          action={
            <Badge variant={activeBriefs.length > 0 ? 'accent' : 'outline'} size="sm">
              {activeBriefs.length} open
            </Badge>
          }
        >
          <CardTitle>Active briefs</CardTitle>
        </CardHeader>

        <CardContent>
          {activeBriefs.length === 0 ? (
            <EmptyState
              compact
              icon={<Briefcase className="h-5 w-5 text-muted" />}
              title="No active briefs right now"
              description="Check back soon or browse other open creator briefs."
              action={
                <Link href="/jobs">
                  <Button variant="outline" size="sm">
                    Browse all jobs
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {activeBriefs.map((brief) => (
                <Link
                  key={brief.id}
                  href={`/jobs/${brief.id}`}
                  className="group flex items-center justify-between gap-4 rounded-xl border border-border bg-canvas p-4 transition hover:border-ink/20 hover:bg-surface"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink group-hover:underline">
                      {brief.title}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      {brief.budget_range ? (
                        <Badge variant="default" size="sm">
                          {brief.budget_range}
                        </Badge>
                      ) : null}
                      {brief.deadline ? (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Due{' '}
                          {new Date(brief.deadline).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      ) : null}
                      {brief.platforms?.length ? (
                        <span>· {brief.platforms.join(', ')}</span>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
