'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import MuxPlayer from '@mux/mux-player-react'
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Mail,
  Pencil,
  Play,
  Sparkles,
  Star,
  Video,
} from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  FieldError,
  Input,
  Label,
  Modal,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui'
import { PORTFOLIO_CATEGORIES, normalizePortfolioCategory } from '@/lib/portfolio-media'
import type {
  PublicCreatorPortfolio,
  PublicPortfolioSocial,
  PublicPortfolioVideo,
} from '@/lib/public-creator-portfolio'

function portfolioBackgroundStyle(style: PublicCreatorPortfolio['backgroundStyle']) {
  if (style === 'grid') {
    return {
      backgroundColor: '#fafaf9',
      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Cpath d='M 40 0 L 0 0 0 40' fill='none' stroke='%23e8e8e4' stroke-width='0.75'/%3E%3C/svg%3E")`,
    }
  }

  if (style === 'dots') {
    return {
      backgroundColor: '#fafaf9',
      backgroundImage: `radial-gradient(circle, rgba(24,24,27,0.09) 1px, transparent 1.2px)`,
      backgroundSize: '24px 24px',
    }
  }

  return {
    background: 'linear-gradient(180deg, #ffffff 0%, #fafaf9 55%, #f5f5f1 100%)',
  }
}

function formatCompactNumber(value: number) {
  if (!value) return '0'
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recent'
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date)
}

function platformLabel(platform: string) {
  if (platform === 'tiktok') return 'TikTok'
  if (platform === 'instagram') return 'Instagram'
  if (platform === 'youtube') return 'YouTube'
  if (platform === 'website') return 'Website'
  return platform ? platform.charAt(0).toUpperCase() + platform.slice(1) : 'Portfolio'
}

function getFirstName(name: string) {
  return name.trim().split(/\s+/).filter(Boolean)[0] || name
}

function getVideoTitle(item: PublicPortfolioVideo) {
  return item.caption?.trim() || `${platformLabel(item.platform)} portfolio sample`
}

function getYouTubeEmbedUrl(youtubeId: string) {
  return `https://www.youtube.com/embed/${youtubeId}?autoplay=1&rel=0&modestbranding=1`
}

function PlatformIcon({ platform, className = 'h-4 w-4' }: { platform: string; className?: string }) {
  if (platform === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.25" fill="currentColor" />
      </svg>
    )
  }
  if (platform === 'youtube') {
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
  if (platform === 'tiktok') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.12v13.58a2.67 2.67 0 1 1-2.67-2.67c.23 0 .45.03.66.08V9.82a5.8 5.8 0 0 0-.66-.04A5.79 5.79 0 1 0 15.82 15V8.07a7.9 7.9 0 0 0 4.62 1.48V6.69h-.85Z" />
      </svg>
    )
  }
  if (platform === 'website') return <ArrowUpRight className={className} />
  return <Video className={className} />
}

function VideoPoster({ item }: { item: PublicPortfolioVideo }) {
  if (item.thumbnailUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.thumbnailUrl}
        alt={getVideoTitle(item)}
        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
    )
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#18181b_0%,#2b2b30_100%)] text-white/80">
      <div className="flex flex-col items-center gap-3 text-center px-4">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-white/15 bg-white/10">
          <PlatformIcon platform={item.platform} className="h-6 w-6" />
        </span>
        <div>
          <p className="text-sm font-semibold text-white">Portfolio video</p>
          <p className="mt-0.5 text-xs text-white/60">Click to play</p>
        </div>
      </div>
    </div>
  )
}

function InlineVideoPlayer({ item, title }: { item: PublicPortfolioVideo; title?: string }) {
  const playerTitle = title || getVideoTitle(item)

  if (item.kind === 'youtube' && item.youtubeId) {
    return (
      <iframe
        title={playerTitle}
        src={getYouTubeEmbedUrl(item.youtubeId)}
        className="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    )
  }

  if (item.kind === 'cloudflare' && item.cloudflareIframeUrl) {
    return (
      <iframe
        title={playerTitle}
        src={item.cloudflareIframeUrl}
        className="h-full w-full"
        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    )
  }

  if (item.kind === 'mux' && item.playbackId) {
    return (
      <MuxPlayer
        streamType="on-demand"
        playbackId={item.playbackId}
        className="h-full w-full object-cover"
      />
    )
  }

  return <video src={item.url} controls playsInline autoPlay className="h-full w-full bg-black object-cover" />
}

function InlinePlayableVideo({
  item,
  title,
  className = '',
}: {
  item: PublicPortfolioVideo
  title?: string
  className?: string
}) {
  const [playing, setPlaying] = useState(false)

  return (
    <div className={`relative overflow-hidden bg-ink ${className}`}>
      {playing ? (
        <InlineVideoPlayer item={item} title={title} />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative block h-full w-full text-left"
          aria-label={`Play ${title || getVideoTitle(item)}`}
        >
          <VideoPoster item={item} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/20" />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface/95 text-ink shadow-elevated transition duration-200 group-hover:scale-105 group-hover:bg-accent">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
          </div>
        </button>
      )}
    </div>
  )
}

function BrandLogoMark({ label }: { label: string }) {
  return (
    <div className="mx-8 flex shrink-0 items-center justify-center whitespace-nowrap font-display text-2xl font-semibold tracking-tight text-ink/45 transition hover:text-ink sm:mx-10 sm:text-3xl">
      {label}
    </div>
  )
}

function VideoCard({ item }: { item: PublicPortfolioVideo }) {
  return (
    <Card padding="none" hoverable className="overflow-hidden flex flex-col">
      <div className="relative aspect-[9/16] overflow-hidden bg-ink">
        <InlinePlayableVideo item={item} className="h-full w-full" />
        <div className="pointer-events-none absolute left-3 top-3">
          <Badge variant="default" size="sm" className="bg-surface/95 backdrop-blur-sm">
            <PlatformIcon platform={item.platform} className="h-3 w-3" />
            <span>{platformLabel(item.platform)}</span>
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink">
          {getVideoTitle(item)}
        </h3>
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span>{item.viewCount > 0 ? `${formatCompactNumber(item.viewCount)} views` : item.category}</span>
          <span>{formatDate(item.createdAt)}</span>
        </div>
      </div>
    </Card>
  )
}

function ReviewCard({
  review,
  featured = false,
}: {
  review: NonNullable<PublicCreatorPortfolio['reviews']>[number]
  featured?: boolean
}) {
  return (
    <Card
      padding="md"
      className={`mx-3 shrink-0 ${featured ? 'w-[320px] sm:w-[400px]' : 'w-[280px] opacity-80 sm:w-[340px]'}`}
    >
      <div className="mb-3 flex items-center gap-0.5 text-amber-500" aria-label="5 out of 5 stars">
        {Array.from({ length: 5 }).map((_, index) => (
          <Star key={index} className="h-3.5 w-3.5 fill-current" />
        ))}
      </div>
      <p className="text-sm leading-relaxed text-ink/85">&ldquo;{review.quote}&rdquo;</p>
      <div className="mt-4 border-t border-border pt-3">
        <p className="text-sm font-semibold text-ink">{review.reviewerName}</p>
        {review.reviewerTitle ? (
          <p className="mt-0.5 text-xs text-muted">{review.reviewerTitle}</p>
        ) : null}
      </div>
    </Card>
  )
}

function FeaturedWorkCard({
  item,
}: {
  item: NonNullable<PublicCreatorPortfolio['featuredWork']>[number]
}) {
  return (
    <Card padding="none" hoverable className="overflow-hidden flex flex-col">
      <div className="p-5 sm:p-6">
        <Badge variant="outline" size="sm">
          {item.label}
        </Badge>
        {item.metric ? (
          <p className="mt-4 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
            {item.metric}
          </p>
        ) : null}
        <h3 className="mt-3 font-display text-xl font-semibold leading-snug tracking-tight text-ink">
          {item.title}
        </h3>
        {item.note ? <p className="mt-2 text-sm leading-relaxed text-muted">{item.note}</p> : null}
      </div>
      {item.video ? (
        <div className="mt-auto border-t border-border bg-ink">
          <div className="aspect-[9/16] w-full">
            <InlinePlayableVideo item={item.video} title={item.title} className="h-full w-full" />
          </div>
        </div>
      ) : null}
    </Card>
  )
}

const BUDGET_OPTIONS = [
  { value: '', label: 'Select budget range' },
  { value: 'under-500', label: 'Under $500' },
  { value: '500-1500', label: '$500 – $1,500' },
  { value: '1500-5000', label: '$1,500 – $5,000' },
  { value: '5000-plus', label: '$5,000+' },
]

const TIMELINE_OPTIONS = [
  { value: '', label: 'Select timeline' },
  { value: 'asap', label: 'As soon as possible' },
  { value: 'within-2-weeks', label: 'Within 2 weeks' },
  { value: 'within-month', label: 'Within a month' },
  { value: 'flexible', label: 'Flexible' },
]

export default function PortfolioPageClient({
  portfolio,
  isOwner,
}: {
  portfolio: PublicCreatorPortfolio
  isOwner: boolean
}) {
  const [activeCategory, setActiveCategory] = useState<string>('All')
  const [copied, setCopied] = useState(false)
  const [inquiryOpen, setInquiryOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [fields, setFields] = useState({
    brandName: '',
    brandEmail: '',
    brandCompany: '',
    budget: '',
    timeline: '',
    message: '',
  })

  const creatorFirstName = getFirstName(portfolio.fullName)

  const socialCTAs = useMemo(
    () =>
      portfolio.socials
        .filter((social) => ['tiktok', 'instagram', 'youtube', 'website'].includes(social.platform))
        .slice(0, 4),
    [portfolio.socials]
  )

  const categoryCounts = useMemo(() => {
    return PORTFOLIO_CATEGORIES.reduce<Record<string, number>>((acc, category) => {
      if (category === 'All') {
        acc[category] = portfolio.portfolioItems.length
      } else {
        acc[category] = portfolio.portfolioItems.filter(
          (item) => normalizePortfolioCategory(item.category) === category
        ).length
      }
      return acc
    }, {})
  }, [portfolio.portfolioItems])

  const tabItems = useMemo(
    () =>
      PORTFOLIO_CATEGORIES.map((category) => ({
        id: category,
        label: category,
        count: categoryCounts[category] || 0,
      })),
    [categoryCounts]
  )

  const filteredPortfolioItems = useMemo(() => {
    return activeCategory === 'All'
      ? portfolio.portfolioItems
      : portfolio.portfolioItems.filter(
          (item) => normalizePortfolioCategory(item.category) === activeCategory
        )
  }, [activeCategory, portfolio.portfolioItems])

  const workedWithLogos = (portfolio.brandLogos || []).slice(0, 8)
  const reviews = (portfolio.reviews || []).slice(0, 8)
  const featuredWork = (portfolio.featuredWork || []).slice(0, 4)
  const ratePackages = portfolio.rateCards || []
  const funFacts = portfolio.funFacts || []

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable
    }
  }

  const openInquiryForPackage = (packageName?: string) => {
    setSubmitted(false)
    setSubmitError('')
    if (packageName) {
      setFields((prev) => ({
        ...prev,
        message: prev.message || `Hi ${creatorFirstName}, we're interested in your "${packageName}" package.`,
      }))
    }
    setInquiryOpen(true)
  }

  const setField =
    (key: keyof typeof fields) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setFields((prev) => ({ ...prev, [key]: e.target.value }))
      setSubmitError('')
    }

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fields.brandName.trim() || !fields.brandEmail.trim() || !fields.message.trim()) {
      setSubmitError('Please include your name, work email, and a quick campaign note.')
      return
    }

    setSubmitting(true)
    setSubmitError('')

    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: portfolio.id,
          ...fields,
        }),
      })

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error || 'Could not send inquiry. Please try again.')
      }

      setSubmitted(true)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main
      className="min-h-screen text-ink"
      style={portfolioBackgroundStyle(portfolio.backgroundStyle)}
    >
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Top bar */}
        <header className="mb-8 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-ink shadow-soft transition hover:-translate-y-0.5 hover:border-ink/20"
          >
            <ArrowLeft className="h-4 w-4 text-muted" />
            <span className="font-display tracking-tight">Otto</span>
            <span className="h-2 w-2 rounded-full bg-accent" />
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
              leftIcon={copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            >
              {copied ? 'Copied link' : 'Share'}
            </Button>

            {isOwner ? (
              <Link href="/profile/edit">
                <Button variant="secondary" size="sm" leftIcon={<Pencil className="h-3.5 w-3.5" />}>
                  Edit profile
                </Button>
              </Link>
            ) : (
              <Button variant="primary" size="sm" onClick={() => openInquiryForPackage()}>
                Work with {creatorFirstName}
              </Button>
            )}
          </div>
        </header>

        {/* Hero */}
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-2.5">
              {portfolio.isAvailable ? (
                <Badge variant="success" dot>
                  Available for bookings
                </Badge>
              ) : (
                <Badge variant="default" dot>
                  Open to inquiries
                </Badge>
              )}

              {portfolio.mainPlatform ? (
                <Badge variant="accent">
                  <PlatformIcon platform={portfolio.mainPlatform} className="h-3 w-3" />
                  <span>{platformLabel(portfolio.mainPlatform)} creator</span>
                </Badge>
              ) : null}

              {portfolio.follower_count ? (
                <Badge variant="outline">{portfolio.follower_count} reach</Badge>
              ) : null}
            </div>

            <div className="flex items-center gap-4">
              <Avatar
                src={portfolio.avatarUrl}
                name={portfolio.fullName}
                size="xl"
                ring
                className="h-16 w-16 ring-accent sm:h-20 sm:w-20"
              />
              <div className="min-w-0">
                <h1 className="font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl">
                  {portfolio.fullName}
                </h1>
                <p className="mt-1 text-sm font-medium text-muted">@{portfolio.handle}</p>
              </div>
            </div>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink/80 sm:text-lg">
              {portfolio.bio ||
                `${portfolio.fullName} creates high-converting short-form product videos with crisp hooks, clear demos, and authentic storytelling.`}
            </p>

            {portfolio.nicheTags.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {portfolio.nicheTags.map((tag) => (
                  <Badge key={tag} variant="default" size="md">
                    {tag}
                  </Badge>
                ))}
              </div>
            ) : null}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={() => openInquiryForPackage()}
                leftIcon={<Mail className="h-4 w-4" />}
              >
                Work with {creatorFirstName}
              </Button>

              {portfolio.bookingUrl ? (
                <a href={portfolio.bookingUrl} target="_blank" rel="noopener noreferrer">
                  <Button
                    variant="outline"
                    size="lg"
                    leftIcon={<Calendar className="h-4 w-4" />}
                    rightIcon={<ArrowUpRight className="h-4 w-4" />}
                  >
                    Book a call
                  </Button>
                </a>
              ) : null}

              {socialCTAs.map((social) => (
                <a
                  key={`${social.platform}-${social.url}`}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button
                    variant="outline"
                    size="md"
                    leftIcon={<PlatformIcon platform={social.platform} className="h-4 w-4" />}
                  >
                    {platformLabel(social.platform)}
                  </Button>
                </a>
              ))}
            </div>
          </div>

          {/* Intro Video Card */}
          {portfolio.introVideo ? (
            <div className="relative mx-auto w-full max-w-[340px]">
              <div
                className="pointer-events-none absolute -inset-3 -z-10 rounded-[32px] bg-accent/30 blur-2xl"
                aria-hidden="true"
              />
              <Card padding="sm" className="rounded-3xl shadow-elevated">
                <div className="overflow-hidden rounded-2xl bg-ink">
                  <div className="aspect-[9/16]">
                    <InlinePlayableVideo
                      item={portfolio.introVideo}
                      title={`Meet ${creatorFirstName}`}
                      className="h-full w-full"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between px-1">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Intro video
                    </p>
                    <p className="font-display text-lg font-semibold text-ink">
                      Meet {creatorFirstName}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-ink">
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </span>
                </div>
              </Card>
            </div>
          ) : null}
        </section>

        {/* Credibility Strip */}
        <section className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card padding="sm" className="flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Portfolio
            </span>
            <p className="mt-2 font-display text-2xl font-bold text-ink">
              {portfolio.stats.totalVideos} video{portfolio.stats.totalVideos === 1 ? '' : 's'}
            </p>
          </Card>

          <Card padding="sm" className="flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              {portfolio.stats.avgViews > 0 ? 'Avg views' : 'Reach'}
            </span>
            <p className="mt-2 font-display text-2xl font-bold text-ink">
              {portfolio.stats.avgViews > 0
                ? formatCompactNumber(portfolio.stats.avgViews)
                : portfolio.follower_count || 'UGC Pro'}
            </p>
          </Card>

          <Card padding="sm" className="flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Response time
            </span>
            <p className="mt-2 inline-flex items-center gap-1.5 font-display text-2xl font-bold text-ink">
              <Clock className="h-5 w-5 text-muted" />
              <span>{portfolio.stats.responseTime}</span>
            </p>
          </Card>

          <Card padding="sm" className="flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Availability
            </span>
            <p className="mt-2 inline-flex items-center gap-1.5 font-display text-2xl font-bold text-ink">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              <span>{portfolio.isAvailable ? 'Open now' : 'Inquire'}</span>
            </p>
          </Card>
        </section>

        {/* Brand Logos Marquee */}
        {workedWithLogos.length > 0 ? (
          <section className="mt-10 overflow-hidden border-y border-border py-6">
            <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted">
              Brands I&apos;ve worked with
            </p>
            <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-canvas to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-canvas to-transparent" />
              <div className="brand-logo-track flex w-max items-center">
                {[...workedWithLogos, ...workedWithLogos, ...workedWithLogos].map((logo, index) => (
                  <BrandLogoMark key={`${logo}-${index}`} label={logo} />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* Category-Filtered Video Showcase */}
        <section id="portfolio" className="mt-14">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="section-label">Portfolio showcase</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Selected work
              </h2>
            </div>

            {portfolio.portfolioItems.length > 0 ? (
              <Tabs
                items={tabItems}
                value={activeCategory}
                onChange={setActiveCategory}
                variant="pill"
                size="sm"
                aria-label="Filter videos by category"
              />
            ) : null}
          </div>

          {portfolio.portfolioItems.length === 0 ? (
            <EmptyState
              icon={<Video className="h-6 w-6 text-ink" />}
              title="No portfolio videos yet"
              description={`Check out ${creatorFirstName}'s social profiles or send a direct inquiry to request private samples.`}
              action={
                <Button variant="primary" onClick={() => openInquiryForPackage()}>
                  Request samples
                </Button>
              }
              secondaryAction={
                socialCTAs[0] ? (
                  <a href={socialCTAs[0].url} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline">
                      View {platformLabel(socialCTAs[0].platform)}
                    </Button>
                  </a>
                ) : undefined
              }
            />
          ) : filteredPortfolioItems.length === 0 ? (
            <EmptyState
              compact
              icon={<Video className="h-5 w-5 text-muted" />}
              title={`No videos in ${activeCategory} yet`}
              description="Try another category tab to explore more of their work."
              action={
                <Button variant="outline" size="sm" onClick={() => setActiveCategory('All')}>
                  Show all videos
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {filteredPortfolioItems.map((item) => (
                <VideoCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </section>

        {/* Featured Work */}
        {featuredWork.length > 0 ? (
          <section className="mt-16">
            <div className="mb-6">
              <p className="section-label">Case studies</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Featured results
              </h2>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {featuredWork.map((item) => (
                <FeaturedWorkCard key={`${item.label}-${item.title}`} item={item} />
              ))}
            </div>
          </section>
        ) : null}

        {/* Reviews */}
        {reviews.length > 0 ? (
          <section className="mt-16 overflow-hidden">
            <div className="mb-6 text-center">
              <p className="section-label">Testimonials</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                What brands say
              </h2>
            </div>
            <div className="relative -mx-4 sm:-mx-6 lg:-mx-8">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-canvas to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-canvas to-transparent" />
              <div className="review-card-track flex w-max items-center py-3">
                {[...reviews, ...reviews].map((review, index) => (
                  <ReviewCard
                    key={`${review.reviewerName}-${index}`}
                    review={review}
                    featured={index % reviews.length === 0}
                  />
                ))}
              </div>
            </div>
          </section>
        ) : null}

        {/* Rate Cards */}
        {ratePackages.length > 0 ? (
          <section className="mt-16">
            <div className="mb-8 text-center">
              <p className="section-label">Packages &amp; pricing</p>
              <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Ways to work with {creatorFirstName}
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {ratePackages.map((pkg, index) => (
                <Card
                  key={`${pkg.rateName}-${index}`}
                  padding="lg"
                  hoverable
                  className="flex flex-col justify-between"
                >
                  <div>
                    <Badge variant={index === 1 ? 'accent' : 'outline'} size="sm">
                      {pkg.rateName}
                    </Badge>
                    <p className="mt-4 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl">
                      {pkg.ratePrice}
                    </p>
                    {pkg.rateDesc ? (
                      <p className="mt-4 text-sm leading-relaxed text-muted">{pkg.rateDesc}</p>
                    ) : null}
                  </div>
                  <div className="mt-6 pt-4 border-t border-border">
                    <Button
                      variant={index === 1 ? 'primary' : 'outline'}
                      fullWidth
                      onClick={() => openInquiryForPackage(pkg.rateName)}
                    >
                      Inquire about {pkg.rateName}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ) : null}

        {/* Fun Facts */}
        {funFacts.length > 0 ? (
          <section className="mt-16">
            <Card padding="lg">
              <div className="mb-6">
                <p className="section-label">About {creatorFirstName}</p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {funFacts.length} {funFacts.length === 1 ? 'thing' : 'things'} to know
                </h2>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {funFacts.slice(0, 6).map((fact, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3.5 rounded-xl border border-border bg-canvas p-4"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-ink">
                      {index + 1}
                    </span>
                    <p className="text-sm leading-relaxed text-ink/90">{fact}</p>
                  </div>
                ))}
              </div>
            </Card>
          </section>
        ) : null}

        {/* Bottom CTA */}
        <section className="mt-16">
          <Card padding="lg" className="bg-ink text-canvas border-ink">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="accent" size="sm">
                Start a campaign
              </Badge>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Ready to collaborate with {creatorFirstName}?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/70 sm:text-base">
                Send your campaign brief directly and get a response within 24 hours — no agency
                middlemen.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => openInquiryForPackage()}
                  leftIcon={<Mail className="h-4 w-4" />}
                >
                  Send an inquiry
                </Button>
                {portfolio.bookingUrl ? (
                  <a href={portfolio.bookingUrl} target="_blank" rel="noopener noreferrer">
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-white/20 bg-white/10 text-white hover:bg-white/15 hover:border-white/35"
                      leftIcon={<Calendar className="h-4 w-4" />}
                    >
                      Book a call
                    </Button>
                  </a>
                ) : null}
              </div>
            </div>
          </Card>
        </section>

        {/* Footer */}
        <footer className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border py-6 text-sm text-muted sm:flex-row">
          <p>
            <span className="font-semibold text-ink">{portfolio.fullName}</span> · Built with{' '}
            <Link href="/" className="font-semibold text-ink hover:underline">
              Otto
            </Link>
          </p>
          <div className="flex items-center gap-2">
            {socialCTAs.map((social) => (
              <a
                key={`${social.platform}-footer`}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={platformLabel(social.platform)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink transition hover:-translate-y-0.5 hover:border-ink/30"
              >
                <PlatformIcon platform={social.platform} className="h-4 w-4" />
              </a>
            ))}
          </div>
        </footer>
      </div>

      {/* Work With Me Inquiry Modal */}
      <Modal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title={submitted ? 'Inquiry sent!' : `Work with ${creatorFirstName}`}
        description={
          submitted
            ? `${creatorFirstName} has received your brief and will reply to your email soon.`
            : 'Share a few details about your product and campaign goals.'
        }
        size="md"
      >
        {submitted ? (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="mt-4 font-display text-lg font-semibold text-ink">
              You&apos;re all set
            </p>
            <p className="mt-1.5 max-w-sm text-sm text-muted">
              We&apos;ve notified {creatorFirstName} about your inquiry. Expect a reply within{' '}
              {portfolio.stats.responseTime}.
            </p>
            <div className="mt-6 flex items-center gap-2.5">
              <Button variant="primary" onClick={() => setInquiryOpen(false)}>
                Done
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setSubmitted(false)
                  setFields({
                    brandName: '',
                    brandEmail: '',
                    brandCompany: '',
                    budget: '',
                    timeline: '',
                    message: '',
                  })
                }}
              >
                Send another
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitInquiry} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="inquiry-name" required>
                  Your name
                </Label>
                <Input
                  id="inquiry-name"
                  required
                  placeholder="Alex Rivera"
                  value={fields.brandName}
                  onChange={setField('brandName')}
                />
              </div>

              <div>
                <Label htmlFor="inquiry-email" required>
                  Work email
                </Label>
                <Input
                  id="inquiry-email"
                  type="email"
                  required
                  placeholder="alex@company.com"
                  value={fields.brandEmail}
                  onChange={setField('brandEmail')}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="inquiry-company">Brand / product</Label>
                <Input
                  id="inquiry-company"
                  placeholder="Acme Labs"
                  value={fields.brandCompany}
                  onChange={setField('brandCompany')}
                />
              </div>

              <div>
                <Label htmlFor="inquiry-budget">Budget</Label>
                <Select
                  id="inquiry-budget"
                  value={fields.budget}
                  onChange={setField('budget')}
                  options={BUDGET_OPTIONS}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="inquiry-timeline">Timeline</Label>
              <Select
                id="inquiry-timeline"
                value={fields.timeline}
                onChange={setField('timeline')}
                options={TIMELINE_OPTIONS}
              />
            </div>

            <div>
              <Label htmlFor="inquiry-message" required>
                Campaign details
              </Label>
              <Textarea
                id="inquiry-message"
                required
                rows={4}
                placeholder="What are you launching, how many deliverables do you need, and any links or references?"
                value={fields.message}
                onChange={setField('message')}
              />
            </div>

            <FieldError message={submitError} />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {portfolio.bookingUrl ? (
                <a
                  href={portfolio.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Or book a call directly
                </a>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setInquiryOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={submitting}>
                  Send inquiry
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </main>
  )
}
