'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Camera, Globe, Link2, Music4, Play, Search, X } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Select,
  SkeletonCard,
} from '@/components/ui'
import { useSession } from '@/lib/auth-client'

type Role = 'brand' | 'creator' | null

type CreatorCardItem = {
  id: string
  name: string
  handle: string
  avatarUrl: string | null
  headline: string | null
  mainPlatform: string
  followerRange: string
  incomeLevel: string
  contentTypes: string[]
  nicheTags: string[]
  topPortfolioThumbnail: string | null
}

type CreatorsResponse = {
  creators: CreatorCardItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

const PLATFORM_OPTIONS = ['all', 'tiktok', 'instagram', 'youtube']
const FOLLOWER_OPTIONS = ['all', '< 1K', '1K – 10K', '10K – 50K', '50K – 250K', '250K – 500K', '500K +']
const NICHE_OPTIONS = [
  'all',
  'SaaS & AI',
  'Tech & Apps',
  'AI Tools',
  'Creator Economy',
  'Productivity',
  'Health & Fitness',
  'Travel',
  'Lifestyle & Vlogs',
  'Gaming',
  'Fintech',
]
const CONTENT_TYPE_OPTIONS = [
  'all',
  'Ad creative',
  'Product review',
  'Tutorial / demo',
  'Lifestyle integrated',
]
const INCOME_OPTIONS = [
  'all',
  'Not sharing',
  '$0 – $500/mo',
  '$500 – $2K/mo',
  '$2K – $5K/mo',
  '$5K+/mo',
]

function PlatformIcon({ platform }: { platform: string }) {
  const normalized = platform.toLowerCase()
  const cls = 'h-3.5 w-3.5'
  if (normalized === 'tiktok') return <Music4 className={cls} />
  if (normalized === 'instagram') return <Camera className={cls} />
  if (normalized === 'youtube') return <Play className={cls} />
  if (normalized === 'website') return <Globe className={cls} />
  return <Link2 className={cls} />
}

function labelCase(value: string) {
  if (!value) return 'Platform'
  if (value === 'tiktok') return 'TikTok'
  if (value === 'instagram') return 'Instagram'
  if (value === 'youtube') return 'YouTube'
  return value
}

function useDebouncedValue(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timeout)
  }, [value, delay])

  return debounced
}

function CreatorCard({ creator, role }: { creator: CreatorCardItem; role: Role }) {
  const trimmedHandle = creator.handle?.replace(/^@+/, '')
  const publicProfileHref = trimmedHandle
    ? `/${trimmedHandle.toLowerCase()}`
    : `/creators/${creator.id}`

  return (
    <Card padding="none" hoverable className="group overflow-hidden flex flex-col">
      <Link href={publicProfileHref} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-canvas">
          {creator.topPortfolioThumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={creator.topPortfolioThumbnail}
              alt={`${creator.name} portfolio preview`}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs font-medium text-muted">
              No portfolio thumbnail yet
            </div>
          )}

          <div className="absolute left-3 top-3">
            <Badge variant="default" size="sm" className="bg-ink/85 text-white border-transparent backdrop-blur-sm">
              <PlatformIcon platform={creator.mainPlatform} />
              <span>{labelCase(creator.mainPlatform)}</span>
            </Badge>
          </div>

          {creator.followerRange ? (
            <div className="absolute right-3 top-3">
              <Badge variant="accent" size="sm">
                {creator.followerRange}
              </Badge>
            </div>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-start gap-3">
          <Avatar src={creator.avatarUrl} name={creator.name} size="lg" />

          <div className="min-w-0 flex-1">
            <Link href={publicProfileHref} className="block">
              <h3 className="truncate font-display text-base font-semibold text-ink hover:underline">
                {creator.name}
              </h3>
            </Link>
            <p className="truncate text-xs text-muted">@{trimmedHandle || 'creator'}</p>
            {creator.headline ? (
              <p className="mt-1 line-clamp-2 text-xs text-muted">{creator.headline}</p>
            ) : null}
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {creator.nicheTags.length > 0 ? (
            creator.nicheTags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="default" size="sm">
                {tag}
              </Badge>
            ))
          ) : (
            <Badge variant="outline" size="sm">
              UGC Creator
            </Badge>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-2">
          <Link href={publicProfileHref} className="flex-1">
            <Button variant="outline" size="sm" fullWidth>
              View profile
            </Button>
          </Link>
          {role === 'brand' ? (
            <Link href={`/jobs/new?invite=${creator.id}`} className="flex-1">
              <Button variant="primary" size="sm" fullWidth>
                Invite to apply
              </Button>
            </Link>
          ) : (
            <Link href={publicProfileHref} className="flex-1">
              <Button variant="secondary" size="sm" fullWidth>
                Inquire
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Card>
  )
}

function ExplorePageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { data: sessionData, isPending: sessionLoading } = useSession()

  const role: Role =
    sessionData?.user?.role === 'brand'
      ? 'brand'
      : sessionData?.user?.role === 'creator'
        ? 'creator'
        : null

  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [platform, setPlatform] = useState(searchParams.get('platform') || 'all')
  const [followerRange, setFollowerRange] = useState(searchParams.get('follower_range') || 'all')
  const [niche, setNiche] = useState(searchParams.get('niche') || 'all')
  const [contentType, setContentType] = useState(searchParams.get('content_type') || 'all')
  const [incomeLevel, setIncomeLevel] = useState(searchParams.get('income_level') || 'all')
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest')
  const [page, setPage] = useState(Number(searchParams.get('page') || '1') || 1)

  const [creators, setCreators] = useState<CreatorCardItem[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)

  const debouncedSearch = useDebouncedValue(search)

  useEffect(() => {
    const query = new URLSearchParams()
    if (debouncedSearch.trim()) query.set('q', debouncedSearch.trim())
    if (platform !== 'all') query.set('platform', platform)
    if (followerRange !== 'all') query.set('follower_range', followerRange)
    if (niche !== 'all') query.set('niche', niche)
    if (contentType !== 'all') query.set('content_type', contentType)
    if (incomeLevel !== 'all') query.set('income_level', incomeLevel)
    if (sort !== 'newest') query.set('sort', sort)
    if (page > 1) query.set('page', String(page))

    const queryString = query.toString()
    router.replace(queryString ? `/explore?${queryString}` : '/explore', { scroll: false })
  }, [contentType, debouncedSearch, followerRange, incomeLevel, niche, page, platform, router, sort])

  useEffect(() => {
    let cancelled = false

    const loadCreators = async () => {
      setLoading(true)
      const query = new URLSearchParams({
        page: String(page),
        page_size: '12',
        sort,
      })

      if (debouncedSearch.trim()) query.set('q', debouncedSearch.trim())
      if (platform !== 'all') query.set('platform', platform)
      if (followerRange !== 'all') query.set('follower_range', followerRange)
      if (niche !== 'all') query.set('niche', niche)
      if (contentType !== 'all') query.set('content_type', contentType)
      if (incomeLevel !== 'all') query.set('income_level', incomeLevel)

      try {
        const response = await fetch(`/api/creators?${query.toString()}`, {
          credentials: 'include',
        })
        if (!response.ok) {
          if (!cancelled) {
            setCreators([])
            setTotal(0)
            setTotalPages(0)
            setLoading(false)
          }
          return
        }

        const payload = (await response.json()) as CreatorsResponse

        if (!cancelled) {
          setCreators(payload.creators || [])
          setTotal(payload.total || 0)
          setTotalPages(payload.totalPages || 0)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setCreators([])
          setTotal(0)
          setTotalPages(0)
          setLoading(false)
        }
      }
    }

    void loadCreators()

    return () => {
      cancelled = true
    }
  }, [contentType, debouncedSearch, followerRange, incomeLevel, niche, page, platform, sort])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, platform, followerRange, niche, contentType, incomeLevel, sort])

  const pageNumbers = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1)
    if (page <= 3) return [1, 2, 3, 4, 5]
    if (page >= totalPages - 2)
      return [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
    return [page - 2, page - 1, page, page + 1, page + 2]
  }, [page, totalPages])

  const resetFilters = () => {
    setSearch('')
    setPlatform('all')
    setFollowerRange('all')
    setNiche('all')
    setContentType('all')
    setIncomeLevel('all')
    setSort('newest')
    setPage(1)
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    platform !== 'all' ||
    followerRange !== 'all' ||
    niche !== 'all' ||
    contentType !== 'all' ||
    incomeLevel !== 'all' ||
    sort !== 'newest'

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="section-label">Creator marketplace</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Explore creators
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Browse creator profiles by platform, niche, and output style. Curated for high-converting UGC partnerships.
            </p>
          </div>

          {!sessionLoading && role === 'creator' ? (
            <Badge variant="accent" size="md" className="self-start lg:self-auto">
              Marketplace preview — brands can invite creators directly
            </Badge>
          ) : null}
        </div>

        <Card padding="md" className="mb-7">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="xl:col-span-2">
              <Label htmlFor="explore-search">Search</Label>
              <div className="relative">
                <Input
                  id="explore-search"
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by name, @handle, or niche..."
                  leftIcon={<Search className="h-4 w-4" />}
                />
                {search.trim() ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-canvas hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            </div>

            <div>
              <Label htmlFor="explore-sort">Sort by</Label>
              <Select
                id="explore-sort"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'most_active', label: 'Most active' },
                  { value: 'highest_follower_range', label: 'Highest follower range' },
                ]}
              />
            </div>

            <div className="flex items-end">
              <Button variant="outline" fullWidth onClick={resetFilters}>
                Reset filters
              </Button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div>
              <Label htmlFor="explore-platform">Platform</Label>
              <Select
                id="explore-platform"
                value={platform}
                onChange={(event) => setPlatform(event.target.value)}
                options={PLATFORM_OPTIONS.map((option) => ({
                  value: option,
                  label: option === 'all' ? 'All platforms' : labelCase(option),
                }))}
              />
            </div>

            <div>
              <Label htmlFor="explore-followers">Follower range</Label>
              <Select
                id="explore-followers"
                value={followerRange}
                onChange={(event) => setFollowerRange(event.target.value)}
                options={FOLLOWER_OPTIONS.map((option) => ({
                  value: option,
                  label: option === 'all' ? 'All ranges' : option,
                }))}
              />
            </div>

            <div>
              <Label htmlFor="explore-niche">Niche</Label>
              <Select
                id="explore-niche"
                value={niche}
                onChange={(event) => setNiche(event.target.value)}
                options={NICHE_OPTIONS.map((option) => ({
                  value: option,
                  label: option === 'all' ? 'All niches' : option,
                }))}
              />
            </div>

            <div>
              <Label htmlFor="explore-content">Content type</Label>
              <Select
                id="explore-content"
                value={contentType}
                onChange={(event) => setContentType(event.target.value)}
                options={CONTENT_TYPE_OPTIONS.map((option) => ({
                  value: option,
                  label: option === 'all' ? 'All content types' : option,
                }))}
              />
            </div>

            <div>
              <Label htmlFor="explore-income">Income level</Label>
              <Select
                id="explore-income"
                value={incomeLevel}
                onChange={(event) => setIncomeLevel(event.target.value)}
                options={INCOME_OPTIONS.map((option) => ({
                  value: option,
                  label: option === 'all' ? 'All income levels' : option,
                }))}
              />
            </div>
          </div>
        </Card>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">
            {loading ? 'Loading creators…' : `${total} creator${total === 1 ? '' : 's'} found`}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted">12 per page</span>
            {hasActiveFilters ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                leftIcon={<X className="h-3.5 w-3.5" />}
              >
                Clear all
              </Button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <SkeletonCard key={index} hasAvatar lines={3} />
            ))}
          </div>
        ) : creators.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6 text-ink" />}
            title="No creators match those filters"
            description="Try broadening your platform, niche, or audience criteria."
            action={
              <Button variant="primary" onClick={resetFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {creators.map((creator) => (
                <CreatorCard key={creator.id} creator={creator} role={role} />
              ))}
            </div>

            {totalPages > 1 ? (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </Button>

                {pageNumbers.map((number) => (
                  <Button
                    key={number}
                    variant={number === page ? 'primary' : 'outline'}
                    size="sm"
                    onClick={() => setPage(number)}
                  >
                    {number}
                  </Button>
                ))}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <SkeletonCard key={index} hasAvatar lines={3} />
              ))}
            </div>
          </div>
        </div>
      }
    >
      <ExplorePageContent />
    </Suspense>
  )
}
