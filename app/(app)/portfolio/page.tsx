'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import MuxPlayer from '@mux/mux-player-react'
import {
  ArrowUpRight,
  Calendar,
  Clock3,
  Pencil,
  Play,
  Video,
} from 'lucide-react'
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  Modal,
  SkeletonCard,
  Tabs,
} from '@/components/ui'
import type {
  PublicCreatorPortfolio,
  PublicPortfolioSocial,
  PublicPortfolioVideo,
} from '@/lib/public-creator-portfolio'
import {
  buildCloudflareIframeUrl,
  buildCloudflareThumbnailUrl,
  extractCloudflareMediaId,
} from '@/lib/cloudflare-media'
import {
  PORTFOLIO_CATEGORIES,
  inferPortfolioCategory,
  isCloudflareStreamUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'

function formatCompactNumber(value: number) {
  if (!value) return '0'
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recent'
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date)
}

function formatResponseTime(hours: number | null) {
  if (!hours) return 'Replies in ~24 hours'
  if (hours < 24) return `Replies in ~${hours} hour${hours === 1 ? '' : 's'}`
  const days = Math.max(1, Math.round(hours / 24))
  return `Replies in ~${days} day${days === 1 ? '' : 's'}`
}

function platformLabel(platform: string) {
  const lower = platform.toLowerCase()
  if (lower === 'tiktok') return 'TikTok'
  if (lower === 'instagram') return 'Instagram'
  if (lower === 'youtube') return 'YouTube'
  if (lower === 'website') return 'Website'
  return platform ? platform.charAt(0).toUpperCase() + platform.slice(1) : 'Portfolio'
}

function getVideoTitle(item: PublicPortfolioVideo) {
  return item.caption?.trim() || `${platformLabel(item.platform)} portfolio sample`
}

function getYouTubeEmbedUrl(youtubeId: string) {
  return `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`
}

function getVideoDisplayUrl(item: PublicPortfolioVideo) {
  if (item.kind === 'youtube' && item.youtubeId) return `https://youtu.be/${item.youtubeId}`
  return item.url
}

function normalizeHandle(value: string) {
  return value
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function parseYoutubeId(url: string) {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/)
  return match?.[1] || ''
}

type CreatorMePayload = {
  id: string
  userId: string
  fullName: string
  handle: string
  bio: string
  avatarUrl: string | null
  availability: string | null
  mainPlatform: string
  followerRange: string
  nicheTags: string[]
  socials: Array<{ platform: string; url: string }>
  portfolioItems: Array<{
    id: string
    url: string
    platform: string | null
    category: string | null
    caption: string | null
    thumbnail_url: string | null
    created_at: string
    sort_order: number | null
    views?: number | null
  }>
}

function buildPortfolioFromApi(data: CreatorMePayload): PublicCreatorPortfolio {
  const handle = normalizeHandle(data.handle || data.fullName || 'creator')
  const socials = (data.socials || [])
    .map((social) => ({
      platform: String(social.platform || '').toLowerCase(),
      url: String(social.url || ''),
    }))
    .filter((social) => social.platform && social.url)

  const portfolioItems: PublicPortfolioVideo[] = [...(data.portfolioItems || [])]
    .sort((a, b) => {
      const aSort = a.sort_order ?? 9999
      const bSort = b.sort_order ?? 9999
      if (aSort !== bSort) return aSort - bSort
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
    .map((item) => {
      const url = String(item.url || '').trim()
      const youtubeId = parseYoutubeId(url)
      const isYoutube = Boolean(youtubeId)
      const isCloudflare = !isYoutube && isCloudflareStreamUrl(url)
      const cloudflareId = isCloudflare ? extractCloudflareMediaId(url) || undefined : undefined
      const isMux = !isYoutube && !isCloudflare && !!url && !/^https?:\/\//i.test(url)
      const platform = String(
        item.platform ||
          (isYoutube ? 'youtube' : isCloudflare ? 'cloudflare' : data.mainPlatform || 'portfolio')
      ).toLowerCase()
      const thumbnailUrl =
        item.thumbnail_url ||
        (youtubeId
          ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
          : cloudflareId
            ? buildCloudflareThumbnailUrl(cloudflareId)
            : null)

      return {
        id: item.id,
        video_url: url,
        url,
        title: item.caption?.trim() || 'Untitled',
        platform,
        category: inferPortfolioCategory({
          caption: item.caption,
          platform,
          category: item.category,
        }),
        kind: isYoutube ? 'youtube' : isCloudflare ? 'cloudflare' : isMux ? 'mux' : 'direct',
        youtubeId: youtubeId || undefined,
        playbackId: isMux ? url : undefined,
        cloudflareId,
        cloudflareIframeUrl: cloudflareId ? buildCloudflareIframeUrl(cloudflareId) : undefined,
        thumbnailUrl,
        caption: item.caption?.trim() || null,
        viewCount: Number(item.views || 0),
        createdAt: item.created_at,
      }
    })

  const totalViews = portfolioItems.reduce((sum, item) => sum + item.viewCount, 0)
  const responseTimeHours = 24

  return {
    id: data.id,
    handle,
    fullName: data.fullName || handle,
    bio: data.bio || null,
    avatarUrl: data.avatarUrl || null,
    userId: data.userId,
    availability: data.availability || null,
    isAvailable: data.availability === 'open' || data.availability === 'available',
    location: null,
    tiktok_url: socials.find((s) => s.platform === 'tiktok')?.url || null,
    instagram_url: socials.find((s) => s.platform === 'instagram')?.url || null,
    youtube_url: socials.find((s) => s.platform === 'youtube')?.url || null,
    facebook_url: socials.find((s) => s.platform === 'facebook')?.url || null,
    niche_tags: data.nicheTags || [],
    nicheTags: data.nicheTags || [],
    main_platform: data.mainPlatform || null,
    mainPlatform: data.mainPlatform || undefined,
    follower_count: data.followerRange || null,
    socials,
    social_links: socials,
    portfolioItems,
    videos: portfolioItems,
    stats: {
      campaignsCompleted: 0,
      completedCampaigns: 0,
      videosDelivered: portfolioItems.length,
      totalVideos: portfolioItems.length,
      avgViews: portfolioItems.length ? Math.round(totalViews / portfolioItems.length) : 0,
      responseTime: formatResponseTime(responseTimeHours),
      responseTimeHours,
      onTimeRate: 100,
      onTimePercentage: 100,
    },
    isOwner: true,
  }
}

function platformIcon(platform: string, className = 'h-4 w-4') {
  const lower = platform.toLowerCase()
  if (lower === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.25" fill="currentColor" />
      </svg>
    )
  }
  if (lower === 'youtube') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M21 12.2c0 2.32-.27 4.01-.55 5.01a2.8 2.8 0 0 1-1.95 1.95c-1 .27-3.03.54-6.5.54s-5.5-.27-6.5-.54a2.8 2.8 0 0 1-1.95-1.95C3.27 16.21 3 14.52 3 12.2s.27-4.01.55-5.01A2.8 2.8 0 0 1 5.5 5.24c1-.27 3.03-.54 6.5-.54s5.5.27 6.5.54a2.8 2.8 0 0 1 1.95 1.95c.28 1 .55 2.69.55 5.01Z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="m10 9 5 3-5 3V9Z" fill="currentColor" />
      </svg>
    )
  }
  if (lower === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.12v13.58a2.67 2.67 0 1 1-2.67-2.67c.23 0 .45.03.66.08V9.82a5.8 5.8 0 0 0-.66-.04A5.79 5.79 0 1 0 15.82 15V8.07a7.9 7.9 0 0 0 4.62 1.48V6.69h-.85Z" />
      </svg>
    )
  }
  if (lower === 'website') return <ArrowUpRight className={className} />
  return <Video className={className} />
}

function SocialLinksRow({ socials }: { socials: PublicPortfolioSocial[] }) {
  if (!socials.length) return null

  return (
    <div className="flex flex-wrap gap-2.5">
      {socials.map((social) => (
        <a
          key={`${social.platform}-${social.url}`}
          href={social.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-ink transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-soft"
        >
          <span>{platformIcon(social.platform)}</span>
          <span>{platformLabel(social.platform)}</span>
        </a>
      ))}
    </div>
  )
}

function VideoCard({ item, onOpen }: { item: PublicPortfolioVideo; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group overflow-hidden rounded-3xl border border-border bg-white text-left shadow-card transition duration-200 hover:-translate-y-1 hover:shadow-elevated"
      aria-label={`Open ${getVideoTitle(item)}`}
    >
      <div className="relative aspect-[9/16] overflow-hidden bg-[#111111]">
        {item.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.thumbnailUrl}
            alt={getVideoTitle(item)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#18181b_0%,#2a2a2f_100%)] text-white/80">
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-white/10">
                {platformIcon(item.platform, 'h-7 w-7')}
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Portfolio video</p>
                <p className="mt-1 text-xs text-white/55">Preview available in player</p>
              </div>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/20" />

        <div className="absolute left-4 top-4 flex items-center gap-2">
          <Badge variant="default" size="sm" className="bg-white/95 text-ink">
            {platformIcon(item.platform, 'h-3.5 w-3.5')}
            <span>{platformLabel(item.platform)}</span>
          </Badge>
          <Badge variant="outline" size="sm" className="border-white/25 bg-black/45 text-white">
            {normalizePortfolioCategory(item.category)}
          </Badge>
        </div>

        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-ink shadow-elevated transition duration-200 group-hover:scale-105">
            <Play className="ml-1 h-6 w-6 fill-current" />
          </span>
        </span>
      </div>

      <div className="space-y-2 p-5">
        <h3 className="line-clamp-2 text-base font-semibold leading-tight text-ink">
          {getVideoTitle(item)}
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{formatCompactNumber(item.viewCount)} views</span>
          <span>•</span>
          <span>{formatDate(item.createdAt)}</span>
        </div>
      </div>
    </button>
  )
}

export default function InternalPortfolioPage() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [portfolio, setPortfolio] = useState<PublicCreatorPortfolio | null>(null)
  const [activeVideo, setActiveVideo] = useState<PublicPortfolioVideo | null>(null)
  const [activeCategory, setActiveCategory] =
    useState<(typeof PORTFOLIO_CATEGORIES)[number]>('All')

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const response = await fetch('/api/creators/me', { cache: 'no-store' })

        if (response.status === 401) {
          window.location.href = '/login'
          return
        }

        if (response.status === 404) {
          throw new Error('No creator profile found yet. Complete onboarding first.')
        }

        if (!response.ok) {
          throw new Error('Could not load your portfolio.')
        }

        const data = (await response.json()) as CreatorMePayload
        if (!cancelled) {
          setPortfolio(buildPortfolioFromApi(data))
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load your portfolio.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const categoryTabItems = useMemo(() => {
    return PORTFOLIO_CATEGORIES.map((tab) => ({
      id: tab,
      label: tab,
      count: !portfolio
        ? 0
        : tab === 'All'
          ? portfolio.portfolioItems.length
          : portfolio.portfolioItems.filter(
              (item) => normalizePortfolioCategory(item.category) === tab
            ).length,
    }))
  }, [portfolio])

  const filteredPortfolioItems = useMemo(() => {
    if (!portfolio) return []
    if (activeCategory === 'All') return portfolio.portfolioItems
    return portfolio.portfolioItems.filter(
      (item) => normalizePortfolioCategory(item.category) === activeCategory
    )
  }, [activeCategory, portfolio])

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-6">
        <SkeletonCard hasAvatar lines={4} />
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      </div>
    )
  }

  if (error || !portfolio) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
        <Card padding="lg">
          <EmptyState
            icon={<Video className="h-7 w-7 text-ink" />}
            title="Portfolio unavailable"
            description={error || 'Could not load your portfolio.'}
            action={
              <Link href="/profile/edit" className="btn-primary">
                Edit profile
              </Link>
            }
            secondaryAction={
              <Link href="/dashboard" className="btn-ghost">
                Back to dashboard
              </Link>
            }
          />
        </Card>
      </div>
    )
  }

  const responseTimeLabel = formatResponseTime(portfolio.stats.responseTimeHours)

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-4 md:px-6">
        <Card padding="none" className="overflow-hidden">
          <div className="grid gap-0 lg:grid-cols-[1.15fr_0.85fr]">
            <div className="p-6 sm:p-8 lg:p-10">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="section-label">Creator portfolio</p>
                  <h1 className="mt-1 font-display text-[clamp(2rem,5vw,3.25rem)] leading-none text-ink">
                    Your portfolio
                  </h1>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    href="/profile/edit?tab=portfolio"
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-ink/30"
                  >
                    <Pencil className="h-4 w-4" />
                    Edit portfolio
                  </Link>
                  <Link
                    href={`/${portfolio.handle}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
                  >
                    View public profile
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              <div className="flex flex-col gap-6 md:flex-row md:items-start">
                <Avatar
                  src={portfolio.avatarUrl || undefined}
                  name={portfolio.fullName}
                  size="xl"
                  ring
                  className="h-28 w-28 text-2xl sm:h-32 sm:w-32"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-ink">
                      {portfolio.fullName}
                    </h2>
                    <Badge variant={portfolio.isAvailable ? 'success' : 'default'} dot>
                      {portfolio.isAvailable ? 'Available now' : 'Busy right now'}
                    </Badge>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
                    <Badge variant="outline">@{portfolio.handle}</Badge>
                    <Link
                      href={`/${portfolio.handle}`}
                      className="inline-flex items-center gap-1 font-medium text-ink hover:underline"
                    >
                      Public link
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {portfolio.bio && (
                    <p className="mt-5 max-w-2xl text-base leading-7 text-[#4f4f49]">
                      {portfolio.bio}
                    </p>
                  )}

                  {portfolio.nicheTags.length > 0 && (
                    <div className="mt-6">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                        Niches
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {portfolio.nicheTags.map((tag) => (
                          <Badge key={tag} variant="outline" size="md">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {portfolio.socials.length > 0 && (
                    <div className="mt-6">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                        Social links
                      </p>
                      <div className="mt-2.5">
                        <SocialLinksRow
                          socials={portfolio.socials.filter((social) =>
                            ['tiktok', 'instagram', 'youtube'].includes(social.platform)
                          )}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <aside className="border-t border-border bg-canvas p-6 sm:p-8 lg:border-l lg:border-t-0 lg:p-10">
              <div className="rounded-3xl bg-ink p-6 text-white shadow-elevated">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/55">
                  Summary
                </p>
                <div className="mt-5 space-y-5">
                  <div>
                    <p className="text-sm text-white/65">Main platform</p>
                    <p className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-white">
                      {platformIcon(portfolio.mainPlatform ?? '')}
                      {platformLabel(portfolio.mainPlatform ?? '')}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-white/65">Portfolio status</p>
                    <p className="mt-1 text-lg font-semibold text-white">
                      {portfolio.stats.totalVideos} video
                      {portfolio.stats.totalVideos === 1 ? '' : 's'} ready to review
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-white/65">Response time</p>
                    <p className="mt-1 inline-flex items-center gap-2 text-lg font-semibold text-white">
                      <Clock3 className="h-4 w-4 text-accent" />
                      {responseTimeLabel}
                    </p>
                  </div>
                </div>
              </div>

              <Card padding="md" className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Stats</p>
                <dl className="mt-4 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-sm text-muted">Campaigns completed</dt>
                    <dd className="text-base font-semibold text-ink">
                      {portfolio.stats.completedCampaigns}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-sm text-muted">Videos delivered</dt>
                    <dd className="text-base font-semibold text-ink">
                      {portfolio.stats.videosDelivered}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-sm text-muted">Average views</dt>
                    <dd className="text-base font-semibold text-ink">
                      {formatCompactNumber(portfolio.stats.avgViews)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-sm text-muted">Response time</dt>
                    <dd className="text-base font-semibold text-ink">
                      {portfolio.stats.responseTimeHours
                        ? `${portfolio.stats.responseTimeHours}h`
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </Card>
            </aside>
          </div>
        </Card>

        <section className="mt-8">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="section-label">Portfolio</p>
              <h2 className="mt-1 font-display text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-ink">
                Videos by category
              </h2>
              <p className="mt-2 text-sm text-muted">
                {portfolio.portfolioItems.length} video
                {portfolio.portfolioItems.length === 1 ? '' : 's'}
              </p>
            </div>
            {portfolio.portfolioItems.length > 0 && (
              <p className="max-w-xl text-sm leading-6 text-muted">
                Selected work designed to show style, edit quality, and platform fit at a glance.
              </p>
            )}
          </div>

          {portfolio.portfolioItems.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={<Video className="h-7 w-7 text-ink" />}
                title="No videos yet"
                description="Add portfolio videos to show brands your best work, editing style, and platform fit."
                action={
                  <Link
                    href="/profile/edit?tab=portfolio"
                    className="btn-primary inline-flex items-center gap-2"
                  >
                    <Pencil className="h-4 w-4" />
                    Edit portfolio
                  </Link>
                }
              />
            </Card>
          ) : (
            <>
              <div className="mb-6">
                <Tabs
                  items={categoryTabItems}
                  value={activeCategory}
                  onChange={(id) =>
                    setActiveCategory(id as (typeof PORTFOLIO_CATEGORIES)[number])
                  }
                />
              </div>

              {filteredPortfolioItems.length === 0 ? (
                <Card padding="md" className="border-dashed bg-canvas">
                  <p className="text-sm text-muted">No videos in this category yet.</p>
                </Card>
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredPortfolioItems.map((item) => (
                    <VideoCard key={item.id} item={item} onOpen={() => setActiveVideo(item)} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
        title={activeVideo ? getVideoTitle(activeVideo) : undefined}
        size="xl"
      >
        {activeVideo && (
          <div className="space-y-4">
            <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
              {activeVideo.kind === 'youtube' && activeVideo.youtubeId ? (
                <iframe
                  title={getVideoTitle(activeVideo)}
                  src={getYouTubeEmbedUrl(activeVideo.youtubeId)}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : activeVideo.kind === 'cloudflare' && activeVideo.cloudflareIframeUrl ? (
                <iframe
                  title={getVideoTitle(activeVideo)}
                  src={activeVideo.cloudflareIframeUrl}
                  className="h-full w-full"
                  allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : activeVideo.kind === 'mux' && activeVideo.playbackId ? (
                <MuxPlayer
                  streamType="on-demand"
                  playbackId={activeVideo.playbackId}
                  autoPlay
                  className="h-full w-full object-contain"
                />
              ) : (
                <video
                  src={activeVideo.url}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full bg-black object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
                <Badge variant="outline">
                  {platformIcon(activeVideo.platform, 'h-3.5 w-3.5')}
                  <span>{platformLabel(activeVideo.platform)}</span>
                </Badge>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  {formatDate(activeVideo.createdAt)}
                </span>
                <span>{formatCompactNumber(activeVideo.viewCount)} views</span>
              </div>
              <a
                href={getVideoDisplayUrl(activeVideo)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-ink transition hover:bg-accent-hover"
              >
                Open original
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
