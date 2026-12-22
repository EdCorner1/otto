import {
  MAX_PORTFOLIO_VIDEOS,
  MIN_PORTFOLIO_VIDEOS,
  MAX_VIDEO_SIZE_BYTES,
  isRealPortfolioVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'

export const TOTAL_STEPS = 5
export const LEGACY_ONBOARDING_STORAGE_KEY = 'otto:onboarding:current-step'
export const LEGACY_ONBOARDING_DRAFT_STORAGE_KEY = 'otto:onboarding:draft'
export const MAX_PORTFOLIO_ITEMS = MAX_PORTFOLIO_VIDEOS
export const MIN_PORTFOLIO_ITEMS = MIN_PORTFOLIO_VIDEOS
export const MAX_BIO_LENGTH = 280
export const MAX_VIDEO_SIZE = MAX_VIDEO_SIZE_BYTES

export type Role = 'creator' | 'brand'

export type PortfolioItem = {
  url: string
  platform: string
  caption: string
  category?: string
  thumbnailUrl?: string | null
}

export type RateCardItem = {
  rateName: string
  ratePrice: string
  rateDesc: string
}

export type OnboardingDraft = {
  role: Role
  firstName: string
  lastName: string
  email: string
  avatarUrl: string
  handle: string
  bio: string
  nicheTags: string[]
  mainPlatform: string
  followerRange: string
  portfolioItems: PortfolioItem[]
  rateCards: RateCardItem[]
  funFacts: string[]
  companyName: string
  companyDescription: string
  industry: string
  website: string
  brandDestination: '/dashboard' | '/jobs/new'
}

export type ProgressResponse = {
  ok?: boolean
  error?: string
  userId?: string
  role: Role
  currentStep: number
  nextStep: number
  totalSteps: number
  progress: number
  onboardingComplete: boolean
  creatorId: string | null
  brandId: string | null
  redirectTo: string | null
  skipped?: boolean
  profile?: Partial<OnboardingDraft>
}

export const STEPS = [
  'Welcome',
  'Basic Info',
  'About You',
  'Portfolio',
  'Preview',
] as const

export const MAIN_PLATFORMS = ['TikTok', 'Instagram', 'YouTube'] as const

export const FOLLOWER_RANGES = [
  '< 1K',
  '1K – 10K',
  '10K – 50K',
  '50K – 250K',
  '250K – 500K',
  '500K +',
] as const

export const NICHE_OPTIONS = [
  'AI Tools & Products',
  'Tech & Gadgets',
  'Health & Fitness',
  'Travel',
  'Finance & Fintech',
  'Gaming',
  'Food & Lifestyle',
  'Fashion & Beauty',
  'Business & Startups',
  'Education',
] as const

export function stepTitle(step: number): string {
  return STEPS[Math.min(Math.max(step - 1, 0), TOTAL_STEPS - 1)]
}

export function hasMinimumViablePortfolio(items: PortfolioItem[]): boolean {
  const validCount = items.filter((item) => isRealPortfolioVideoUrl(item.url || '')).length
  return validCount >= MIN_PORTFOLIO_ITEMS && validCount <= MAX_PORTFOLIO_ITEMS
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

export function normalizeOnboardingError(message: string, fallback: string): string {
  const clean = (message || '').trim()
  if (!clean) return fallback
  if (
    clean.toLowerCase().includes('missing auth token') ||
    clean.toLowerCase().includes('not authenticated')
  ) {
    return 'Your session expired. Please sign in again.'
  }
  return clean
}

export function blankDraft(): OnboardingDraft {
  return {
    role: 'creator',
    firstName: '',
    lastName: '',
    email: '',
    avatarUrl: '',
    handle: '',
    bio: '',
    nicheTags: [],
    mainPlatform: 'TikTok',
    followerRange: '',
    portfolioItems: [],
    rateCards: [
      { rateName: '', ratePrice: '', rateDesc: '' },
      { rateName: '', ratePrice: '', rateDesc: '' },
    ],
    funFacts: ['', ''],
    companyName: '',
    companyDescription: '',
    industry: '',
    website: '',
    brandDestination: '/dashboard',
  }
}

export function mergeDraft(
  base: OnboardingDraft,
  incoming?: Partial<OnboardingDraft> | null
): OnboardingDraft {
  if (!incoming) return base

  return {
    ...base,
    ...incoming,
    role:
      incoming.role === 'brand'
        ? 'brand'
        : incoming.role === 'creator'
          ? 'creator'
          : base.role,
    nicheTags: Array.isArray(incoming.nicheTags)
      ? incoming.nicheTags.filter((tag): tag is string => typeof tag === 'string').slice(0, 10)
      : base.nicheTags,
    portfolioItems: Array.isArray(incoming.portfolioItems)
      ? incoming.portfolioItems
          .map((item) => ({
            url: String(item?.url || '').trim(),
            platform: String(item?.platform || '').trim(),
            caption: String(item?.caption || '').trim(),
            category: normalizePortfolioCategory(String(item?.category || '')),
            thumbnailUrl: typeof item?.thumbnailUrl === 'string' ? item.thumbnailUrl : null,
          }))
          .filter((item) => item.url)
          .slice(0, MAX_PORTFOLIO_ITEMS)
      : base.portfolioItems,
    rateCards: Array.isArray(incoming.rateCards)
      ? incoming.rateCards
          .map((item) => ({
            rateName: String(item?.rateName || '').trim(),
            ratePrice: String(item?.ratePrice || '').trim(),
            rateDesc: String(item?.rateDesc || '').trim(),
          }))
          .slice(0, 3)
      : base.rateCards,
    funFacts: Array.isArray(incoming.funFacts)
      ? incoming.funFacts.map((fact) => String(fact || '').trim()).slice(0, 3)
      : base.funFacts,
    brandDestination:
      incoming.brandDestination === '/jobs/new' ? '/jobs/new' : base.brandDestination,
  }
}
