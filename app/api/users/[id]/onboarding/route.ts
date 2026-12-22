import { NextRequest, NextResponse } from 'next/server'
import { eq, inArray } from 'drizzle-orm'
import {
  brands,
  creatorTags,
  creators,
  db,
  portfolioItems as portfolioItemsTable,
  user as userTable,
} from '@/db'
import { requireUser, UnauthorizedError, type SessionUser } from '@/lib/session'
import { normalizeHandleInput } from '@/lib/reserved-handles'
import {
  MAX_PORTFOLIO_VIDEOS,
  MIN_PORTFOLIO_VIDEOS,
  detectPortfolioPlatform,
  inferPortfolioCategory,
  inferPortfolioThumbnail,
  inferPortfolioType,
  isRealPortfolioVideoUrl,
} from '@/lib/portfolio-media'

export const runtime = 'nodejs'

type Role = 'creator' | 'brand'

type CreatorOnboardingProfile = {
  name?: string
  handle?: string
  main_platform?: string
  niche?: string
  audience_size?: string
  portfolio_links?: string[]
}

type BrandOnboardingProfile = {
  company_name?: string
  website?: string
  description?: string
  industry?: string
  first_job_brief?: string
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ')
}

function normalizeTag(value: string) {
  return cleanText(value).toLowerCase().replace(/\s+/g, '-')
}

function fallbackName(sessionUser: SessionUser) {
  const name = cleanText(sessionUser.name)
  if (name) return name
  const emailPrefix = cleanText((sessionUser.email || '').split('@')[0] || '')
  return emailPrefix || 'User'
}

async function upsertCreatorProfile({
  sessionUser,
  profile,
}: {
  sessionUser: SessionUser
  profile: CreatorOnboardingProfile
}) {
  const displayName = cleanText(profile.name) || fallbackName(sessionUser)
  const handle = normalizeHandleInput(String(profile.handle || ''))
  const mainPlatform = normalizeTag(profile.main_platform || 'other') || 'other'
  const niche = cleanText(profile.niche)
  const audienceSize = cleanText(profile.audience_size)
  const portfolioLinks = Array.isArray(profile.portfolio_links)
    ? profile.portfolio_links
        .map((link) => cleanText(link))
        .filter((url) => isRealPortfolioVideoUrl(url))
        .slice(0, MAX_PORTFOLIO_VIDEOS)
    : []

  if (
    portfolioLinks.length < MIN_PORTFOLIO_VIDEOS ||
    portfolioLinks.length > MAX_PORTFOLIO_VIDEOS
  ) {
    throw new Error(
      `Add between ${MIN_PORTFOLIO_VIDEOS} and ${MAX_PORTFOLIO_VIDEOS} valid portfolio videos.`
    )
  }

  const generatedBio = niche
    ? `${niche} creator${profile.main_platform ? ` focused on ${cleanText(profile.main_platform)}` : ''}.`
    : null

  const [existingCreator] = await db
    .select({ id: creators.id })
    .from(creators)
    .where(eq(creators.userId, sessionUser.id))
    .limit(1)

  let creatorId = existingCreator?.id

  const creatorValues = {
    userId: sessionUser.id,
    displayName,
    ...(handle ? { handle } : {}),
    bio: generatedBio,
    ...(niche ? { niche } : {}),
    availability: 'open',
    updatedAt: new Date(),
  }

  if (creatorId) {
    await db.update(creators).set(creatorValues).where(eq(creators.id, creatorId))
  } else {
    const [inserted] = await db
      .insert(creators)
      .values(creatorValues)
      .returning({ id: creators.id })
    creatorId = inserted?.id
  }

  if (!creatorId) throw new Error('Creator profile id missing.')

  const existingTags = await db
    .select({ id: creatorTags.id, tag: creatorTags.tag })
    .from(creatorTags)
    .where(eq(creatorTags.creatorId, creatorId))

  const managedTagPrefixes = ['handle:', 'main_platform:', 'followers:', 'niche:']
  const managedTagIds = existingTags
    .filter((row) => managedTagPrefixes.some((prefix) => row.tag.startsWith(prefix)))
    .map((row) => row.id)

  if (managedTagIds.length > 0) {
    await db.delete(creatorTags).where(inArray(creatorTags.id, managedTagIds))
  }

  const tagPayload = [
    ...(handle ? [`handle:${handle}`] : []),
    ...(mainPlatform ? [`main_platform:${mainPlatform}`] : []),
    ...(audienceSize ? [`followers:${audienceSize}`] : []),
    ...(niche ? [`niche:${niche}`] : []),
  ].map((tag) => ({ creatorId: creatorId as string, tag }))

  if (tagPayload.length > 0) {
    await db.insert(creatorTags).values(tagPayload)
  }

  await db.delete(portfolioItemsTable).where(eq(portfolioItemsTable.creatorId, creatorId))

  const portfolioPayload = portfolioLinks.map((url, index) => {
    const platform = detectPortfolioPlatform(url, mainPlatform)
    return {
      creatorId: creatorId as string,
      url,
      videoUrl: url,
      platform,
      category: inferPortfolioCategory({ caption: null, platform }),
      caption: null,
      type: inferPortfolioType(url),
      thumbnailUrl: inferPortfolioThumbnail(url, platform),
      sortOrder: index,
    }
  })

  await db.insert(portfolioItemsTable).values(portfolioPayload)
}

async function upsertBrandProfile({
  sessionUser,
  profile,
}: {
  sessionUser: SessionUser
  profile: BrandOnboardingProfile
}) {
  const companyName = cleanText(profile.company_name) || fallbackName(sessionUser)
  const website = cleanText(profile.website) || null
  const description = cleanText(profile.description) || null
  const industry = cleanText(profile.industry) || null

  const [existingBrand] = await db
    .select({ id: brands.id })
    .from(brands)
    .where(eq(brands.userId, sessionUser.id))
    .limit(1)

  const brandValues = {
    userId: sessionUser.id,
    companyName,
    website,
    bio: description,
    industry,
    updatedAt: new Date(),
  }

  if (existingBrand?.id) {
    await db.update(brands).set(brandValues).where(eq(brands.id, existingBrand.id))
  } else {
    await db.insert(brands).values(brandValues)
  }
}

async function handleRequest(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await requireUser(request.headers)
    const { id } = await params

    if (sessionUser.id !== id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const role = body?.role as Role | undefined
    const onboardingProfile =
      body?.profile && typeof body.profile === 'object' ? body.profile : null

    if (role === 'creator') {
      await upsertCreatorProfile({
        sessionUser,
        profile: (onboardingProfile || {}) as CreatorOnboardingProfile,
      })
    }

    if (role === 'brand') {
      await upsertBrandProfile({
        sessionUser,
        profile: (onboardingProfile || {}) as BrandOnboardingProfile,
      })
    }

    await db
      .update(userTable)
      .set({
        ...(role === 'creator' || role === 'brand' ? { role } : {}),
        onboardingCompleted: true,
        onboardingStep: 5,
        updatedAt: new Date(),
      })
      .where(eq(userTable.id, sessionUser.id))

    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not complete onboarding.'
    const status = message.includes('portfolio videos') ? 400 : 500
    return NextResponse.json({ error: message }, { status })
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleRequest(request, context)
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleRequest(request, context)
}
