import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import {
  creatorSocials,
  creatorTags,
  creators,
  db,
  portfolioItems as portfolioItemsTable,
  user as userTable,
} from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import {
  MAX_PORTFOLIO_VIDEOS,
  MIN_PORTFOLIO_VIDEOS,
  detectPortfolioPlatform,
  inferPortfolioCategory,
  inferPortfolioThumbnail,
  inferPortfolioType,
  isRealPortfolioVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'

export const runtime = 'nodejs'

type PortfolioItemInput = {
  type?: 'video' | 'image' | 'link'
  url: string
  caption?: string | null
  category?: string | null
  platform?: string | null
}

type CreatorPayload = {
  display_name: string
  headline: string
  bio: string
  location?: string | null
  hourly_rate?: string | number | null
  website: string
  avatar_url?: string | null
}

function normalizeCsv(input: unknown, prefix: string, limit = 12) {
  if (typeof input !== 'string') return []
  return input
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, limit)
    .map((item) => `${prefix}:${item}`)
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await requireUser(request.headers)
    const body = await request.json()

    const creator = (body?.creator || {}) as CreatorPayload
    const socials = Array.isArray(body?.socials) ? body.socials : []
    const portfolioInput = (
      Array.isArray(body?.portfolioItems) ? body.portfolioItems : []
    ) as PortfolioItemInput[]
    const skillsCsv = body?.skillsCsv
    const experienceSummary = body?.experienceSummary
    const hobbiesCsv = body?.hobbiesCsv

    const primarySocialCount = socials.filter(
      (s: { platform?: string; url?: string }) =>
        ['tiktok', 'instagram', 'youtube'].includes(String(s.platform)) &&
        String(s.url || '').trim()
    ).length

    if (
      !creator.display_name?.trim() ||
      !creator.headline?.trim() ||
      !creator.bio?.trim() ||
      !creator.website?.trim()
    ) {
      return NextResponse.json({ error: 'Missing required creator fields.' }, { status: 400 })
    }

    if (primarySocialCount < 1) {
      return NextResponse.json(
        { error: 'Add at least one TikTok, Instagram, or YouTube link.' },
        { status: 400 }
      )
    }

    const validPortfolioItems = portfolioInput.filter((item) =>
      isRealPortfolioVideoUrl(String(item.url || ''))
    )

    if (
      validPortfolioItems.length < MIN_PORTFOLIO_VIDEOS ||
      validPortfolioItems.length > MAX_PORTFOLIO_VIDEOS
    ) {
      return NextResponse.json(
        {
          error: `Add between ${MIN_PORTFOLIO_VIDEOS} and ${MAX_PORTFOLIO_VIDEOS} valid portfolio videos.`,
        },
        { status: 400 }
      )
    }

    const [existingCreator] = await db
      .select({ id: creators.id })
      .from(creators)
      .where(eq(creators.userId, sessionUser.id))
      .limit(1)

    const hourlyRateValue =
      creator.hourly_rate !== undefined &&
      creator.hourly_rate !== null &&
      String(creator.hourly_rate).trim() !== '' &&
      Number.isFinite(Number(creator.hourly_rate))
        ? String(Number(creator.hourly_rate))
        : null

    const creatorValues = {
      userId: sessionUser.id,
      displayName: creator.display_name.trim(),
      headline: creator.headline.trim(),
      bio: creator.bio.trim(),
      hourlyRate: hourlyRateValue,
      avatarUrl: creator.avatar_url?.trim() || null,
      availability: 'open',
      updatedAt: new Date(),
    }

    let creatorId = existingCreator?.id

    if (creatorId) {
      await db.update(creators).set(creatorValues).where(eq(creators.id, creatorId))
    } else {
      const [inserted] = await db
        .insert(creators)
        .values(creatorValues)
        .returning({ id: creators.id })
      creatorId = inserted?.id
    }

    if (!creatorId) {
      throw new Error('Creator profile id missing.')
    }

    await db.delete(creatorTags).where(eq(creatorTags.creatorId, creatorId))
    await db.delete(creatorSocials).where(eq(creatorSocials.creatorId, creatorId))
    await db.delete(portfolioItemsTable).where(eq(portfolioItemsTable.creatorId, creatorId))

    const tagValues = [
      ...normalizeCsv(skillsCsv, 'skill'),
      ...(typeof experienceSummary === 'string' && experienceSummary.trim()
        ? [`exp:${experienceSummary.trim()}`]
        : []),
      ...normalizeCsv(hobbiesCsv, 'hobby'),
    ].map((tag) => ({ creatorId, tag }))

    if (tagValues.length > 0) {
      await db.insert(creatorTags).values(tagValues)
    }

    const socialValues = [
      ...socials
        .filter((social: { platform?: string; url?: string }) => String(social?.url || '').trim())
        .map((social: { platform?: string; url?: string }) => ({
          creatorId,
          platform: String(social.platform).trim().toLowerCase(),
          url: String(social.url).trim(),
        })),
      { creatorId, platform: 'website', url: creator.website.trim() },
    ]

    if (socialValues.length > 0) {
      await db.insert(creatorSocials).values(socialValues)
    }

    const portfolioValues = validPortfolioItems.map((item, index) => {
      const url = String(item.url).trim()
      const platform = detectPortfolioPlatform(url, item.platform)
      const caption = item.caption?.trim() || null
      return {
        creatorId,
        type: item.type || inferPortfolioType(url),
        url,
        videoUrl: url,
        platform,
        category: normalizePortfolioCategory(
          item.category || inferPortfolioCategory({ caption, platform })
        ),
        caption,
        thumbnailUrl: inferPortfolioThumbnail(url, platform),
        sortOrder: index,
      }
    })

    await db.insert(portfolioItemsTable).values(portfolioValues)

    await db
      .update(userTable)
      .set({
        role: 'creator',
        name: creator.display_name.trim(),
        onboardingCompleted: true,
        onboardingStep: 5,
        updatedAt: new Date(),
      })
      .where(eq(userTable.id, sessionUser.id))

    return NextResponse.json({ ok: true, creatorId })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    console.error('creator_onboarding_failed', error)
    const message =
      error instanceof Error && error.message.includes('failed')
        ? error.message
        : 'Could not finish creator onboarding. Please try again.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
