'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft,
  Camera,
  Clock3,
  ExternalLink,
  Globe,
  Link2,
  Music4,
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
  Modal,
  Skeleton,
  SkeletonCard,
  Tabs,
  Textarea,
} from '@/components/ui'
import { useSession } from '@/lib/auth-client'
import {
  buildYouTubeEmbedUrl,
  detectPortfolioPlatform,
  inferPortfolioCategory,
  inferPortfolioThumbnail,
  isCloudflareStreamUrl,
  isDirectVideoUrl,
  isRealPortfolioVideoUrl,
  normalizePortfolioCategory,
  PORTFOLIO_CATEGORIES,
} from '@/lib/portfolio-media'
import { extractCloudflareMediaId } from '@/lib/cloudflare-media'

type CreatorProfileResponse = {
  id: string
  userId?: string
  fullName: string
  handle: string
  bio: string
  avatarUrl: string | null
  mainPlatform: string
  followerRange: string
  incomeRange: string
  nicheTags: string[]
  socials: Array<{ platform: string; url: string }>
  portfolioItems: Array<{
    id: string
    url: string
    type: string
    platform: string | null
    caption: string | null
    category?: string | null
    thumbnail_url: string | null
  }>
}

const CLOUDFLARE_SUBDOMAIN =
  process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_SUBDOMAIN || 'customer-ptaqr8qc63pdtfzg'

function normalizePlatform(value?: string | null) {
  return (value || '').toLowerCase().trim()
}

function PlatformIcon({ platform }: { platform: string }) {
  const normalized = normalizePlatform(platform)
  const cls = 'h-3.5 w-3.5'
  if (normalized === 'tiktok') return <Music4 className={cls} />
  if (normalized === 'instagram') return <Camera className={cls} />
  if (normalized === 'youtube') return <Play className={cls} />
  if (normalized === 'twitter' || normalized === 'x')
    return <span className="text-[11px] font-semibold leading-none">X</span>
  if (normalized === 'website') return <Globe className={cls} />
  return <Link2 className={cls} />
}

function platformLabel(value: string) {
  if (!value) return 'Platform'
  if (value === 'tiktok') return 'TikTok'
  if (value === 'instagram') return 'Instagram'
  if (value === 'youtube') return 'YouTube'
  if (value === 'twitter' || value === 'x') return 'X'
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function deriveThumbnail(item: CreatorProfileResponse['portfolioItems'][number]) {
  return inferPortfolioThumbnail(item.url, item.platform) || item.thumbnail_url || ''
}

function formatResponseTimeFromPortfolioCount(count: number) {
  if (count >= 6) return 'Fast replies likely'
  if (count >= 3) return 'Profile is review-ready'
  return 'Still building depth'
}

function getFirstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName
}

export default function CreatorPublicProfilePage() {
  const params = useParams()
  const creatorId = params.id as string
  const { data: sessionData } = useSession()

  const [profile, setProfile] = useState<CreatorProfileResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteMessage, setInviteMessage] = useState(
    'Hey! We’d love to invite you to apply for an upcoming campaign on Otto.'
  )
  const [inviteState, setInviteState] = useState<'idle' | 'sent'>('idle')
  const [activeCategory, setActiveCategory] = useState<string>('All')

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const profileResponse = await fetch(`/api/creators/${creatorId}`, {
          credentials: 'include',
        })

        if (!profileResponse.ok) {
          if (!cancelled) {
            setError('Creator not found')
            setLoading(false)
          }
          return
        }

        const profileData = (await profileResponse.json()) as CreatorProfileResponse
        if (!cancelled) {
          setProfile(profileData)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setError('Creator not found')
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [creatorId])

  const isOwner = Boolean(
    sessionData?.user?.id && profile?.userId && sessionData.user.id === profile.userId
  )
  const isBrandViewer = sessionData?.user?.role === 'brand'

  const visiblePlatforms = useMemo(() => {
    if (!profile) return []
    const candidates = [profile.mainPlatform, ...profile.socials.map((social) => social.platform)]
    return Array.from(
      new Set(candidates.map((platform) => normalizePlatform(platform)).filter(Boolean))
    ).slice(0, 4)
  }, [profile])

  const viablePortfolioItems = useMemo(() => {
    if (!profile) return []
    return profile.portfolioItems.filter((item) => isRealPortfolioVideoUrl(item.url || ''))
  }, [profile])

  const creatorFirstName = useMemo(
    () => (profile ? getFirstName(profile.fullName) : 'this creator'),
    [profile]
  )
  const profileReadiness =
    viablePortfolioItems.length >= 6
      ? 'Strong'
      : viablePortfolioItems.length >= 3
        ? 'Review-ready'
        : 'In progress'
  const responseTimeLabel = formatResponseTimeFromPortfolioCount(viablePortfolioItems.length)

  const categoryCounts = useMemo(() => {
    return PORTFOLIO_CATEGORIES.reduce<Record<string, number>>((acc, category) => {
      if (category === 'All') {
        acc[category] = viablePortfolioItems.length
      } else {
        acc[category] = viablePortfolioItems.filter((item) => {
          const platform = detectPortfolioPlatform(item.url, item.platform)
          const normalized = normalizePortfolioCategory(
            item.category || inferPortfolioCategory({ caption: item.caption || '', platform })
          )
          return normalized === category
        }).length
      }
      return acc
    }, {})
  }, [viablePortfolioItems])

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
    if (activeCategory === 'All') return viablePortfolioItems

    return viablePortfolioItems.filter((item) => {
      const platform = detectPortfolioPlatform(item.url, item.platform)
      const normalized = normalizePortfolioCategory(
        item.category || inferPortfolioCategory({ caption: item.caption || '', platform })
      )
      return normalized === activeCategory
    })
  }, [activeCategory, viablePortfolioItems])

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
        <Skeleton className="h-5 w-36" />
        <SkeletonCard hasAvatar lines={4} />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
          <SkeletonCard lines={2} />
        </div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <EmptyState
          icon={<Video className="h-6 w-6 text-ink" />}
          title="Creator not found"
          description="This profile doesn't exist or has been removed."
          action={
            <Link href="/explore">
              <Button variant="primary">Back to marketplace</Button>
            </Link>
          }
        />
      </div>
    )
  }

  const publicHandleHref = profile.handle
    ? `/${profile.handle.replace(/^@+/, '').toLowerCase()}`
    : null

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to marketplace
          </Link>

          {publicHandleHref ? (
            <Link href={publicHandleHref}>
              <Button variant="outline" size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                Public portfolio
              </Button>
            </Link>
          ) : null}
        </div>

        <Card padding="none" className="mb-8 overflow-hidden">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
            <div className="p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <Avatar src={profile.avatarUrl} name={profile.fullName} size="xl" />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                      {profile.fullName}
                    </h1>
                    {profile.followerRange ? (
                      <Badge variant="accent" size="sm">
                        {profile.followerRange}
                      </Badge>
                    ) : null}
                    <Badge variant="outline" size="sm">
                      {profileReadiness}
                    </Badge>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2.5 text-sm text-muted">
                    <span>@{profile.handle || 'creator'}</span>
                    {profile.mainPlatform ? (
                      <Badge variant="default" size="sm">
                        <PlatformIcon platform={normalizePlatform(profile.mainPlatform)} />
                        <span>{platformLabel(normalizePlatform(profile.mainPlatform))}</span>
                      </Badge>
                    ) : null}
                  </div>

                  <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink/80">
                    {profile.bio || 'This creator is building out their Otto profile.'}
                  </p>

                  {visiblePlatforms.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {visiblePlatforms.map((platform) => (
                        <Badge key={platform} variant="outline" size="sm">
                          <PlatformIcon platform={platform} />
                          <span>{platformLabel(platform)}</span>
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  {profile.nicheTags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {profile.nicheTags.map((niche) => (
                        <Badge key={niche} variant="default" size="sm">
                          {niche}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <aside className="border-t border-border bg-canvas/70 p-6 sm:p-8 lg:border-l lg:border-t-0 flex flex-col justify-between gap-5">
              <div className="rounded-2xl bg-ink p-5 text-white">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
                  At a glance
                </p>
                <div className="mt-4 space-y-3.5">
                  <div>
                    <p className="text-xs text-white/65">Portfolio readiness</p>
                    <p className="mt-0.5 inline-flex items-center gap-2 text-base font-semibold">
                      <Sparkles className="h-4 w-4 text-accent" />
                      {viablePortfolioItems.length} sample{viablePortfolioItems.length === 1 ? '' : 's'} ready
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-white/65">Response signal</p>
                    <p className="mt-0.5 inline-flex items-center gap-2 text-base font-semibold">
                      <Clock3 className="h-4 w-4 text-accent" />
                      {responseTimeLabel}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-white/65">Brand fit</p>
                    <p className="mt-0.5 inline-flex items-center gap-2 text-base font-semibold">
                      <Star className="h-4 w-4 text-accent" />
                      {profile.nicheTags.length > 0
                        ? `${profile.nicheTags.length} niche signal${profile.nicheTags.length === 1 ? '' : 's'}`
                        : 'General UGC profile'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {isOwner ? (
                  <Link href="/profile/edit" className="block">
                    <Button variant="outline" fullWidth>
                      Edit profile
                    </Button>
                  </Link>
                ) : isBrandViewer ? (
                  <Button variant="primary" fullWidth onClick={() => setShowInviteModal(true)}>
                    Invite {creatorFirstName} to apply
                  </Button>
                ) : publicHandleHref ? (
                  <Link href={publicHandleHref} className="block">
                    <Button variant="primary" fullWidth>
                      Work with {creatorFirstName}
                    </Button>
                  </Link>
                ) : (
                  <Link href="/signup?type=brand" className="block">
                    <Button variant="primary" fullWidth>
                      Hire this creator
                    </Button>
                  </Link>
                )}
              </div>
            </aside>
          </div>
        </Card>

        <section>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                UGC Samples
              </h2>
              <p className="mt-1 text-xs text-muted">
                {viablePortfolioItems.length} item{viablePortfolioItems.length === 1 ? '' : 's'}
              </p>
            </div>

            {viablePortfolioItems.length >= 3 ? (
              <Tabs
                items={tabItems}
                value={activeCategory}
                onChange={setActiveCategory}
                variant="pill"
                size="sm"
              />
            ) : null}
          </div>

          {viablePortfolioItems.length < 3 ? (
            <EmptyState
              icon={<Video className="h-6 w-6 text-ink" />}
              title="Creator is building their portfolio"
              description="Check back soon for more sample videos, or connect directly to discuss a brief."
              action={
                publicHandleHref ? (
                  <Link href={publicHandleHref}>
                    <Button variant="primary">View public page</Button>
                  </Link>
                ) : (
                  <Link href="/signup?type=brand">
                    <Button variant="primary">Hire this creator</Button>
                  </Link>
                )
              }
            />
          ) : filteredPortfolioItems.length === 0 ? (
            <EmptyState
              compact
              title="No videos in this category yet"
              description="Try another category tab to explore more samples."
              action={
                <Button variant="outline" size="sm" onClick={() => setActiveCategory('All')}>
                  Show all samples
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredPortfolioItems.map((item) => {
                const platform = detectPortfolioPlatform(item.url, item.platform)
                const thumbnail = deriveThumbnail(item)
                const youtubeEmbedUrl = buildYouTubeEmbedUrl(item.url)
                const cloudflareId = isCloudflareStreamUrl(item.url)
                  ? extractCloudflareMediaId(item.url)
                  : null
                const cloudflareIframeUrl = cloudflareId
                  ? `https://${CLOUDFLARE_SUBDOMAIN}.cloudflarestream.com/${cloudflareId}/iframe`
                  : ''
                const directVideo = isDirectVideoUrl(item.url) && !cloudflareIframeUrl

                return (
                  <Card key={item.id} padding="none" hoverable className="overflow-hidden">
                    <div className="relative aspect-[9/16] bg-ink">
                      {cloudflareIframeUrl ? (
                        <iframe
                          src={cloudflareIframeUrl}
                          title={item.caption || 'Cloudflare portfolio sample'}
                          className="h-full w-full"
                          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                          allowFullScreen
                        />
                      ) : directVideo ? (
                        <video src={item.url} controls className="h-full w-full object-cover" />
                      ) : youtubeEmbedUrl ? (
                        <iframe
                          src={youtubeEmbedUrl}
                          title={item.caption || 'YouTube portfolio sample'}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : thumbnail ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block h-full w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumbnail}
                            alt={item.caption || 'Portfolio sample'}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ) : (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex h-full w-full flex-col items-center justify-center gap-2 text-sm text-white/75"
                        >
                          <Play className="h-6 w-6" />
                          <span>Video sample</span>
                        </a>
                      )}

                      <div className="pointer-events-none absolute left-3 top-3">
                        <Badge
                          variant="default"
                          size="sm"
                          className="bg-ink/80 text-white border-transparent backdrop-blur-sm"
                        >
                          <PlatformIcon platform={platform} />
                          <span>{platformLabel(platform)}</span>
                        </Badge>
                      </div>
                    </div>

                    <div className="p-3.5">
                      <p className="line-clamp-2 text-sm font-medium text-ink">
                        {item.caption || 'Untitled sample'}
                      </p>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title={`Invite ${profile.fullName} to apply`}
        description="Write a message they'll receive with your campaign invite, or jump straight to creating a brief."
        footer={
          <>
            <Button variant="outline" onClick={() => setShowInviteModal(false)}>
              Cancel
            </Button>
            <Link href={`/jobs/new?invite=${profile.id}`}>
              <Button variant="secondary">Create brief</Button>
            </Link>
            <Button
              variant="primary"
              disabled={!inviteMessage.trim()}
              onClick={() => {
                setInviteState('sent')
                setTimeout(() => {
                  setShowInviteModal(false)
                  setInviteState('idle')
                }, 900)
              }}
            >
              {inviteState === 'sent' ? 'Invite saved' : 'Send invite'}
            </Button>
          </>
        }
      >
        <Textarea
          rows={5}
          value={inviteMessage}
          onChange={(event) => setInviteMessage(event.target.value)}
          placeholder="Share the campaign details and why they're a fit..."
        />
      </Modal>
    </div>
  )
}
