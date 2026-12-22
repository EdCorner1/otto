import { asc, desc, eq, ilike } from 'drizzle-orm'
import {
  creatorFunFacts,
  creatorRateCards,
  creators,
  creatorSocials,
  creatorTags,
  db,
  hasDatabaseUrl,
  portfolioItems,
} from '@/db'
import { inferPortfolioCategory, isCloudflareStreamUrl, type PortfolioCategory } from '@/lib/portfolio-media'
import { extractCloudflareMediaId } from '@/lib/cloudflare-media'

export function getCloudflareStreamSubdomain(): string {
  return (
    process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_SUBDOMAIN ||
    process.env.CLOUDFLARE_STREAM_SUBDOMAIN ||
    'customer-ptaqr8qc63pdtfzg'
  )
}

export interface PublicPortfolioSocial {
  platform: string
  url: string
  label?: string
}

export interface PublicPortfolioReview {
  quote: string
  reviewerName: string
  reviewerTitle: string | null
}

export interface PublicFeaturedWork {
  label: string
  metric: string | null
  title: string
  note: string | null
  video?: PublicPortfolioVideo | null
}

export interface PublicPortfolioVideo {
  id: string
  video_url: string
  url: string
  title: string
  platform: string
  category: PortfolioCategory
  kind: string
  youtubeId?: string
  playbackId?: string
  cloudflareId?: string
  cloudflareIframeUrl?: string
  thumbnailUrl: string | null
  caption: string | null
  viewCount: number
  createdAt: string
}

export interface PublicCreatorPortfolio {
  id: string
  handle: string
  fullName: string
  headline?: string | null
  bio: string | null
  avatarUrl: string | null
  userId: string
  availability: string | null
  isAvailable: boolean
  location: string | null
  tiktok_url: string | null
  instagram_url: string | null
  youtube_url: string | null
  facebook_url: string | null
  niche_tags: string[]
  nicheTags: string[]
  main_platform: string | null
  mainPlatform?: string
  follower_count: string | null
  socials: PublicPortfolioSocial[]
  social_links: PublicPortfolioSocial[]
  brandLogos?: string[]
  introVideo?: PublicPortfolioVideo | null
  reviews?: PublicPortfolioReview[]
  featuredWork?: PublicFeaturedWork[]
  backgroundStyle?: 'plain' | 'grid' | 'dots'
  bookingUrl?: string | null
  portfolioItems: PublicPortfolioVideo[]
  videos: PublicPortfolioVideo[]
  stats: {
    campaignsCompleted: number
    completedCampaigns: number
    videosDelivered: number
    totalVideos: number
    avgViews: number
    responseTime: string
    responseTimeHours: number | null
    onTimeRate: number
    onTimePercentage: number | null
  }
  isOwner: boolean
  rateCards?: Array<{ rateName: string; ratePrice: string; rateDesc: string }>
  funFacts?: string[]
}

type CreatorTagRow = { tag: string }
type CreatorSocialRow = { platform: string; url: string }

type PortfolioItemLike = {
  id: string
  url: string | null
  videoUrl?: string | null
  title?: string | null
  type?: string | null
  platform?: string | null
  category?: string | null
  caption?: string | null
  thumbnailUrl?: string | null
  createdAt: Date | string
  sortOrder?: number | null
  views?: number | null
}

function normalizeHandle(handle: string) {
  return handle.trim().replace(/^@+/, '').toLowerCase()
}

function normalizePlatform(value: string | null | undefined) {
  return (value || '').trim().toLowerCase()
}

function parseCreatorMeta(tags: CreatorTagRow[]) {
  const read = (prefix: string) =>
    tags.find((t) => t.tag.startsWith(prefix))?.tag.replace(prefix, '').trim() || ''

  return {
    handle: read('handle:'),
    mainPlatform: normalizePlatform(read('main_platform:')),
    followerRange: read('followers:'),
    incomeRange: read('income:'),
    nicheTags: tags
      .filter((t) => t.tag.startsWith('niche:'))
      .map((t) => t.tag.replace('niche:', '').trim())
      .filter(Boolean),
    introVideoUrl: read('intro_video:'),
    reviews: tags
      .filter((t) => t.tag.startsWith('review:'))
      .map((t) => {
        const parts = t.tag
          .replace('review:', '')
          .split('|')
          .map((part) => part.trim())
        return {
          quote: parts[0] || '',
          reviewerName: parts[1] || 'Brand partner',
          reviewerTitle: parts[2] || null,
        }
      })
      .filter((review) => review.quote),
    backgroundStyle: (() => {
      const value = read('background:').toLowerCase()
      return value === 'grid' || value === 'dots' ? value : 'plain'
    })(),
    featuredWork: tags
      .filter((t) => t.tag.startsWith('featured:'))
      .map((t) => {
        const parts = t.tag
          .replace('featured:', '')
          .split('|')
          .map((part) => part.trim())
        if (parts.length >= 4) {
          return {
            label: parts[0] || 'Featured',
            metric: parts[1] || null,
            title: parts[2] || '',
            note: parts[3] || null,
          }
        }
        return {
          label: parts[0] || 'Featured',
          metric: null,
          title: parts[1] || '',
          note: parts[2] || null,
        }
      })
      .filter((item) => item.title),
  }
}

function inferPlatformFromUrl(url: string) {
  const normalized = url.toLowerCase()
  if (normalized.includes('tiktok.com')) return 'tiktok'
  if (normalized.includes('instagram.com')) return 'instagram'
  if (normalized.includes('youtube.com') || normalized.includes('youtu.be')) return 'youtube'
  if (normalized.includes('facebook.com')) return 'facebook'
  return ''
}

function getYoutubeId(url: string) {
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/)
  return match?.[1]
}

function inferThumbnail(url: string, platform: string, explicitThumbnail: string | null | undefined) {
  if (explicitThumbnail) return explicitThumbnail
  if (platform === 'youtube') {
    const youtubeId = getYoutubeId(url)
    if (youtubeId) return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
  }
  if (platform === 'cloudflare' || isCloudflareStreamUrl(url)) {
    const mediaId = extractCloudflareMediaId(url)
    if (mediaId) {
      return `https://${getCloudflareStreamSubdomain()}.cloudflarestream.com/${mediaId}/thumbnails/thumbnail.jpg`
    }
  }
  return null
}

async function findCreatorIdByHandle(normalizedHandle: string): Promise<string | null> {
  if (!hasDatabaseUrl()) return null

  const tagValue = `handle:${normalizedHandle}`

  const [tagRow] = await db
    .select({ creatorId: creatorTags.creatorId })
    .from(creatorTags)
    .where(eq(creatorTags.tag, tagValue))
    .limit(1)

  if (tagRow?.creatorId) return tagRow.creatorId

  const [legacyCreator] = await db
    .select({ id: creators.id })
    .from(creators)
    .where(ilike(creators.handle, normalizedHandle))
    .limit(1)

  return legacyCreator?.id || null
}

async function buildPublicCreatorPortfolio(
  creatorId: string,
  fallbackHandle: string,
  currentUserId?: string
): Promise<PublicCreatorPortfolio | null> {
  if (!hasDatabaseUrl()) return null

  const [creatorRow] = await db
    .select({
      id: creators.id,
      userId: creators.userId,
      handle: creators.handle,
      displayName: creators.displayName,
      headline: creators.headline,
      bio: creators.bio,
      avatarUrl: creators.avatarUrl,
      availability: creators.availability,
      bookingUrl: creators.bookingUrl,
    })
    .from(creators)
    .where(eq(creators.id, creatorId))
    .limit(1)

  if (!creatorRow) return null

  const [tags, socialsRaw, items, rateCardsData, funFactsData] = await Promise.all([
    db
      .select({ tag: creatorTags.tag })
      .from(creatorTags)
      .where(eq(creatorTags.creatorId, creatorId)),
    db
      .select({ platform: creatorSocials.platform, url: creatorSocials.url })
      .from(creatorSocials)
      .where(eq(creatorSocials.creatorId, creatorId)),
    db
      .select()
      .from(portfolioItems)
      .where(eq(portfolioItems.creatorId, creatorId))
      .orderBy(asc(portfolioItems.sortOrder), desc(portfolioItems.createdAt))
      .limit(24),
    db
      .select({
        rateName: creatorRateCards.rateName,
        ratePrice: creatorRateCards.ratePrice,
        rateDesc: creatorRateCards.rateDesc,
      })
      .from(creatorRateCards)
      .where(eq(creatorRateCards.creatorId, creatorId))
      .orderBy(asc(creatorRateCards.sortOrder)),
    db
      .select({ fact: creatorFunFacts.fact })
      .from(creatorFunFacts)
      .where(eq(creatorFunFacts.creatorId, creatorId))
      .orderBy(asc(creatorFunFacts.sortOrder)),
  ])

  const meta = parseCreatorMeta(tags)
  const subdomain = getCloudflareStreamSubdomain()

  const brandLogos = tags
    .map((item) => item.tag || '')
    .filter((tag) => tag.startsWith('brand:'))
    .map((tag) => tag.slice('brand:'.length).trim())
    .filter(Boolean)

  const socials: PublicPortfolioSocial[] = (socialsRaw as CreatorSocialRow[])
    .map((social) => ({
      platform: normalizePlatform(social.platform),
      url: social.url,
    }))
    .filter((social) => social.platform && social.url)

  const buildPublicVideo = (item: PortfolioItemLike, fallbackId: string): PublicPortfolioVideo => {
    const url = String(item.videoUrl || item.url || '').trim()
    const platform =
      normalizePlatform(item.platform) || inferPlatformFromUrl(url) || meta.mainPlatform || 'portfolio'
    const youtubeId = getYoutubeId(url)
    const isYoutube = Boolean(youtubeId)
    const isCloudflare = !isYoutube && isCloudflareStreamUrl(url)
    const cloudflareId = isCloudflare ? extractCloudflareMediaId(url) || undefined : undefined
    const isMux = !isYoutube && !isCloudflare && !!url && !/^https?:\/\//i.test(url)

    const createdAtIso =
      item.createdAt instanceof Date ? item.createdAt.toISOString() : String(item.createdAt)

    return {
      id: item.id || fallbackId,
      video_url: url,
      url,
      title: item.title?.trim() || item.caption?.trim() || 'Untitled',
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
      cloudflareIframeUrl: cloudflareId
        ? `https://${subdomain}.cloudflarestream.com/${cloudflareId}/iframe`
        : undefined,
      thumbnailUrl: inferThumbnail(url, platform, item.thumbnailUrl),
      caption: item.caption?.trim() || item.title?.trim() || null,
      viewCount: typeof item.views === 'number' ? item.views : 0,
      createdAt: createdAtIso,
    }
  }

  const videos: PublicPortfolioVideo[] = items.map((item) => buildPublicVideo(item, item.id))

  const resolvedHandle = meta.handle || creatorRow.handle || fallbackHandle
  const fullName = creatorRow.displayName?.trim() || resolvedHandle || 'Creator'

  const introVideo = meta.introVideoUrl
    ? buildPublicVideo(
        {
          id: `intro-${creatorRow.id}`,
          url: meta.introVideoUrl,
          videoUrl: meta.introVideoUrl,
          title: 'Intro video',
          platform: inferPlatformFromUrl(meta.introVideoUrl) || meta.mainPlatform || 'portfolio',
          category: 'Tech & Apps',
          caption: `Meet ${fullName}`,
          thumbnailUrl: null,
          createdAt: new Date().toISOString(),
          sortOrder: -1,
          views: 0,
        },
        `intro-${creatorRow.id}`
      )
    : null

  const rateCards = rateCardsData.map((r) => ({
    rateName: r.rateName,
    ratePrice: r.ratePrice,
    rateDesc: r.rateDesc,
  }))

  const funFacts = funFactsData.map((f) => f.fact)

  const totalViews = videos.reduce((sum, video) => sum + video.viewCount, 0)
  const totalVideos = videos.length

  const socialUrl = (platform: string) =>
    socials.find((social) => social.platform === platform)?.url || null
  const availability = creatorRow.availability || null
  const isAvailable = availability === 'open' || availability === 'available'

  return {
    id: creatorRow.id,
    handle: resolvedHandle,
    fullName,
    headline: creatorRow.headline || null,
    bio: creatorRow.bio || null,
    avatarUrl: creatorRow.avatarUrl || null,
    userId: creatorRow.userId,
    availability,
    isAvailable,
    location: null,
    tiktok_url: socialUrl('tiktok'),
    instagram_url: socialUrl('instagram'),
    youtube_url: socialUrl('youtube'),
    facebook_url: socialUrl('facebook'),
    niche_tags: meta.nicheTags,
    nicheTags: meta.nicheTags,
    main_platform: meta.mainPlatform || null,
    mainPlatform: meta.mainPlatform || undefined,
    follower_count: meta.followerRange || null,
    socials,
    social_links: socials,
    brandLogos,
    introVideo,
    reviews: meta.reviews,
    featuredWork: meta.featuredWork.map((item, index) => ({
      ...item,
      video: videos[index] || null,
    })),
    backgroundStyle:
      meta.backgroundStyle === 'grid' || meta.backgroundStyle === 'dots'
        ? meta.backgroundStyle
        : 'plain',
    bookingUrl: creatorRow.bookingUrl || undefined,
    rateCards,
    funFacts,
    portfolioItems: videos,
    videos,
    stats: {
      campaignsCompleted: 0,
      completedCampaigns: 0,
      videosDelivered: totalVideos,
      totalVideos,
      avgViews: totalVideos > 0 ? Math.round(totalViews / totalVideos) : 0,
      responseTime: '~2 hours',
      responseTimeHours: 2,
      onTimeRate: 100,
      onTimePercentage: null,
    },
    isOwner: Boolean(currentUserId && currentUserId === creatorRow.userId),
  }
}

export async function getPublicCreatorPortfolioByHandle(
  handle: string,
  currentUserId?: string
): Promise<PublicCreatorPortfolio | null> {
  const normalizedHandle = normalizeHandle(handle)
  if (!normalizedHandle) return null

  const creatorId = await findCreatorIdByHandle(normalizedHandle)
  if (!creatorId) return null

  return buildPublicCreatorPortfolio(creatorId, normalizedHandle, currentUserId)
}

export async function getPublicCreatorPortfolioById(
  creatorId: string,
  currentUserId?: string
): Promise<PublicCreatorPortfolio | null> {
  if (!creatorId?.trim()) return null
  return buildPublicCreatorPortfolio(creatorId.trim(), '', currentUserId)
}
