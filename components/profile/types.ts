import type { CSSProperties } from 'react'
import {
  DIRECT_VIDEO_PLATFORM,
  MAX_PORTFOLIO_VIDEOS,
  MAX_VIDEO_SIZE_BYTES,
  MIN_PORTFOLIO_VIDEOS,
  inferPortfolioThumbnail,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'

export type Role = 'creator' | 'brand'
export type BackgroundStyle = 'plain' | 'grid' | 'dots'

export type PortfolioDraft = {
  id: string
  url: string
  platform: string
  caption: string
  category: string
  thumbnailUrl?: string | null
}

export type RateCardDraft = {
  rateName: string
  ratePrice: string
  rateDesc: string
}

export type CreatorDraftSnapshot = {
  fullName: string
  handle: string
  bio: string
  avatarUrl: string
  mainPlatform: string
  followerRange: string
  incomeRange: string
  nicheInput: string
  introVideoUrl: string
  backgroundStyle: BackgroundStyle
  bookingUrl: string
  rateCards: RateCardDraft[]
  funFacts: string[]
  portfolioItems: Array<{ url: string; platform: string; caption: string; category: string }>
}

export type BrandDraftSnapshot = {
  companyName: string
  companyDescription: string
  logoUrl: string
  industry: string
  websiteUrl: string
}

export type HealthChecklistItem = {
  id: string
  label: string
  done: boolean
  weight: number
  ctaLabel: string
  onJump: () => void
}

export const MAIN_PLATFORMS = ['tiktok', 'instagram', 'youtube'] as const
export const VIDEO_ACCEPT = 'video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v'
export const FOLLOWER_RANGES = [
  '< 1K',
  '1K – 10K',
  '10K – 50K',
  '50K – 250K',
  '250K – 500K',
  '500K +',
] as const
export const INCOME_RANGES = [
  'Not sharing',
  '$0 – $500/mo',
  '$500 – $2K/mo',
  '$2K – $5K/mo',
  '$5K+/mo',
] as const
export const STEPS = ['Basic Info', 'Stats', 'Portfolio', 'Review'] as const
export const MAX_PORTFOLIO_ITEMS = MAX_PORTFOLIO_VIDEOS
export const MAX_VIDEO_SIZE = MAX_VIDEO_SIZE_BYTES
export const MIN_PORTFOLIO_ITEMS = MIN_PORTFOLIO_VIDEOS
export const PORTFOLIO_TAB_STORAGE_KEY = 'otto:profile:portfolio-active-tab'

export const BACKGROUND_STYLES: Array<{
  id: BackgroundStyle
  label: string
  description: string
  previewClass: string
  previewStyle?: CSSProperties
}> = [
  {
    id: 'plain',
    label: 'Plain',
    description: 'Clean light background, as it is now.',
    previewClass: 'bg-[linear-gradient(180deg,#ffffff_0%,#f7f7f2_100%)]',
  },
  {
    id: 'grid',
    label: 'Grid',
    description: 'Subtle Otto homepage grid pattern.',
    previewClass: 'bg-[#fafaf9]',
    previewStyle: {
      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Cpath d='M 40 0 L 0 0 0 40' fill='none' stroke='%23e8e8e4' stroke-width='0.75'/%3E%3C/svg%3E")`,
    },
  },
  {
    id: 'dots',
    label: 'Dots',
    description: 'Soft dotted pattern with the same Otto feel.',
    previewClass: 'bg-[#fafaf9]',
    previewStyle: {
      backgroundImage: 'radial-gradient(circle, rgba(54,53,53,0.12) 1px, transparent 1.2px)',
      backgroundSize: '18px 18px',
    },
  },
]

export function labelPlatform(platform: string) {
  const lower = platform.toLowerCase()
  if (lower === 'tiktok') return 'TikTok'
  if (lower === 'instagram') return 'Instagram'
  if (lower === 'youtube') return 'YouTube'
  if (lower === DIRECT_VIDEO_PLATFORM || lower === 'direct') return 'Direct upload'
  if (lower === 'cloudflare') return 'Cloudflare'
  return platform
}

export function normalizePortfolioDrafts(items: PortfolioDraft[]) {
  return items
    .map((item) => ({
      url: item.url.trim(),
      platform: item.platform.trim().toLowerCase(),
      caption: item.caption.trim(),
      category: normalizePortfolioCategory(item.category),
    }))
    .filter((item) => item.url && item.platform)
    .slice(0, MAX_PORTFOLIO_ITEMS)
}

export function createCreatorSnapshot(input: CreatorDraftSnapshot): string {
  return JSON.stringify({
    fullName: input.fullName.trim(),
    handle: input.handle.trim().replace(/^@+/, ''),
    bio: input.bio.trim(),
    avatarUrl: input.avatarUrl.trim(),
    mainPlatform: input.mainPlatform.trim().toLowerCase(),
    followerRange: input.followerRange.trim(),
    incomeRange: input.incomeRange.trim(),
    nicheInput: input.nicheInput
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 8),
    introVideoUrl: input.introVideoUrl.trim(),
    backgroundStyle: input.backgroundStyle,
    bookingUrl: input.bookingUrl.trim(),
    rateCards: input.rateCards,
    funFacts: input.funFacts,
    portfolioItems: input.portfolioItems,
  })
}

export function createBrandSnapshot(input: BrandDraftSnapshot): string {
  return JSON.stringify({
    companyName: input.companyName.trim(),
    companyDescription: input.companyDescription.trim(),
    logoUrl: input.logoUrl.trim(),
    industry: input.industry.trim(),
    websiteUrl: input.websiteUrl.trim(),
  })
}

export function derivePortfolioThumbnail(item: PortfolioDraft) {
  return item.thumbnailUrl || inferPortfolioThumbnail(item.url, item.platform)
}
