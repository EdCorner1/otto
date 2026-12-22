import { NextRequest, NextResponse } from 'next/server'
import { and, asc, desc, eq, ilike, inArray, ne } from 'drizzle-orm'
import {
  creatorFunFacts,
  creatorRateCards,
  creatorSocials,
  creatorTags,
  creators,
  db,
  portfolioItems as portfolioItemsTable,
} from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { deletePublicFile } from '@/lib/storage'
import { isReservedHandle, normalizeHandleInput } from '@/lib/reserved-handles'
import { getPublicCreatorPortfolioByHandle } from '@/lib/public-creator-portfolio'
import {
  MAX_PORTFOLIO_VIDEOS,
  detectPortfolioPlatform,
  inferPortfolioCategory,
  inferPortfolioThumbnail,
  inferPortfolioType,
  isVercelBlobUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

type PortfolioInput = {
  url: string
  platform: string
  caption?: string
  category?: string
}

type SocialInput = {
  platform: string
  url: string
}

type RateCardInput = {
  rateName?: string
  ratePrice?: string
  rateDesc?: string
  rate_name?: string
  rate_price?: string
  rate_desc?: string
}

type FunFactInput = {
  fact: string
}

type PatchPayload = {
  fullName?: string
  handle?: string
  bio?: string
  avatarUrl?: string | null
  mainPlatform?: string
  followerRange?: string
  incomeRange?: string
  nicheTags?: string[]
  introVideoUrl?: string | null
  backgroundStyle?: string
  bookingUrl?: string | null
  socials?: SocialInput[]
  portfolioItems?: PortfolioInput[]
  rateCards?: RateCardInput[]
  funFacts?: Array<string | FunFactInput>
}

function normalizeTag(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, '-')
}

function cleanText(value: string) {
  return value.trim().replace(/\s+/g, ' ')
}

function cleanOptionalUrl(value: string | null | undefined) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function parseCreatorMeta(tags: Array<{ tag: string }>) {
  const read = (prefix: string) =>
    tags.find((t) => t.tag.startsWith(prefix))?.tag.slice(prefix.length).trim() || ''
  return {
    handle: read('handle:'),
    mainPlatform: read('main_platform:'),
    followerRange: read('followers:'),
    incomeRange: read('income:'),
    introVideoUrl: read('intro_video:'),
    backgroundStyle: read('background:') || 'plain',
    nicheTags: tags
      .filter((t) => t.tag.startsWith('niche:'))
      .map((t) => t.tag.slice('niche:'.length).trim())
      .filter(Boolean),
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params

    let creatorRow: typeof creators.$inferSelect | undefined

    if (id === 'me') {
      const sessionUser = await requireUser(request.headers)
      const [found] = await db
        .select()
        .from(creators)
        .where(eq(creators.userId, sessionUser.id))
        .limit(1)
      creatorRow = found
    } else {
      const [found] = await db
        .select()
        .from(creators)
        .where(eq(creators.id, id))
        .limit(1)
      creatorRow = found
    }

    if (!creatorRow) {
      return NextResponse.json({ error: 'Creator not found' }, { status: 404 })
    }

    const [tagsRows, socialsRows, portfolioRows, rateCardsRows, funFactsRows] =
      await Promise.all([
        db
          .select({ tag: creatorTags.tag })
          .from(creatorTags)
          .where(eq(creatorTags.creatorId, creatorRow.id)),
        db
          .select({ platform: creatorSocials.platform, url: creatorSocials.url })
          .from(creatorSocials)
          .where(eq(creatorSocials.creatorId, creatorRow.id)),
        db
          .select({
            id: portfolioItemsTable.id,
            url: portfolioItemsTable.url,
            type: portfolioItemsTable.type,
            platform: portfolioItemsTable.platform,
            caption: portfolioItemsTable.caption,
            category: portfolioItemsTable.category,
            thumbnail_url: portfolioItemsTable.thumbnailUrl,
            created_at: portfolioItemsTable.createdAt,
            sort_order: portfolioItemsTable.sortOrder,
            views: portfolioItemsTable.views,
          })
          .from(portfolioItemsTable)
          .where(eq(portfolioItemsTable.creatorId, creatorRow.id))
          .orderBy(asc(portfolioItemsTable.sortOrder), desc(portfolioItemsTable.createdAt)),
        db
          .select({
            id: creatorRateCards.id,
            rate_name: creatorRateCards.rateName,
            rate_price: creatorRateCards.ratePrice,
            rate_desc: creatorRateCards.rateDesc,
            sort_order: creatorRateCards.sortOrder,
          })
          .from(creatorRateCards)
          .where(eq(creatorRateCards.creatorId, creatorRow.id))
          .orderBy(asc(creatorRateCards.sortOrder)),
        db
          .select({
            id: creatorFunFacts.id,
            fact: creatorFunFacts.fact,
            sort_order: creatorFunFacts.sortOrder,
          })
          .from(creatorFunFacts)
          .where(eq(creatorFunFacts.creatorId, creatorRow.id))
          .orderBy(asc(creatorFunFacts.sortOrder)),
      ])

    const meta = parseCreatorMeta(tagsRows)
    const resolvedHandle = creatorRow.handle || meta.handle

    const portfolioItems = portfolioRows.map((item) => ({
      ...item,
      category: normalizePortfolioCategory(
        item.category || inferPortfolioCategory({ caption: item.caption, platform: item.platform })
      ),
      created_at: item.created_at.toISOString(),
    }))

    const rateCards = rateCardsRows.map((card) => ({
      id: card.id,
      rate_name: card.rate_name,
      rate_price: card.rate_price,
      rate_desc: card.rate_desc,
      rateName: card.rate_name,
      ratePrice: card.rate_price,
      rateDesc: card.rate_desc,
      sort_order: card.sort_order,
    }))

    let publicPortfolio = null
    if (resolvedHandle) {
      try {
        publicPortfolio = await getPublicCreatorPortfolioByHandle(resolvedHandle)
      } catch {
        publicPortfolio = null
      }
    }

    return NextResponse.json({
      id: creatorRow.id,
      userId: creatorRow.userId,
      user_id: creatorRow.userId,
      fullName: creatorRow.displayName || '',
      display_name: creatorRow.displayName || '',
      handle: resolvedHandle,
      bio: creatorRow.bio || '',
      avatarUrl: creatorRow.avatarUrl || null,
      avatar_url: creatorRow.avatarUrl || null,
      availability: creatorRow.availability || 'open',
      mainPlatform: meta.mainPlatform,
      followerRange: meta.followerRange,
      incomeRange: meta.incomeRange,
      nicheTags: meta.nicheTags,
      introVideoUrl: meta.introVideoUrl || '',
      backgroundStyle:
        meta.backgroundStyle === 'grid' || meta.backgroundStyle === 'dots'
          ? meta.backgroundStyle
          : 'plain',
      bookingUrl: creatorRow.bookingUrl || null,
      booking_url: creatorRow.bookingUrl || null,
      socials: socialsRows,
      creator_socials: socialsRows,
      creator_tags: tagsRows,
      portfolioItems,
      portfolio_items: portfolioItems,
      rateCards,
      creator_rate_cards: rateCards,
      funFacts: funFactsRows,
      creator_fun_facts: funFactsRows,
      publicPortfolio,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch creator profile.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireUser(request.headers)
    const { id } = await context.params

    const [creator] = await db
      .select({ id: creators.id, userId: creators.userId, avatarUrl: creators.avatarUrl })
      .from(creators)
      .where(id === 'me' ? eq(creators.userId, sessionUser.id) : eq(creators.id, id))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Creator not found.' }, { status: 404 })
    }

    if (creator.userId !== sessionUser.id) {
      return NextResponse.json({ error: 'You can only update your own profile.' }, { status: 403 })
    }

    const body = (await request.json()) as PatchPayload
    const fullName = cleanText(body.fullName || '')
    const handle = normalizeHandleInput(body.handle || '')
    const bio = (body.bio || '').trim()
    const avatarUrl = cleanOptionalUrl(body.avatarUrl)
    const mainPlatform = normalizeTag(body.mainPlatform || '')
    const followerRange = (body.followerRange || '').trim()
    const incomeRange = (body.incomeRange || '').trim()
    const nicheTags = Array.isArray(body.nicheTags)
      ? body.nicheTags.map((tag) => cleanText(tag)).filter(Boolean).slice(0, 8)
      : []
    const introVideoUrl = cleanOptionalUrl(body.introVideoUrl)
    const backgroundStyle = ['plain', 'grid', 'dots'].includes(String(body.backgroundStyle || ''))
      ? String(body.backgroundStyle)
      : 'plain'
    const bookingUrl = body.bookingUrl ? String(body.bookingUrl).trim() : null

    const socials = Array.isArray(body.socials)
      ? body.socials
          .map((social) => ({
            platform: normalizeTag(String(social.platform || '')),
            url: String(social.url || '').trim(),
          }))
          .filter((social) => social.platform && social.url)
      : []

    const portfolioItems = Array.isArray(body.portfolioItems)
      ? body.portfolioItems
          .map((item) => {
            const url = String(item.url || '').trim()
            const requestedPlatform = normalizeTag(String(item.platform || ''))
            const platform = detectPortfolioPlatform(url, requestedPlatform)
            const caption = (item.caption || '').trim()
            return {
              url,
              platform,
              caption,
              category: normalizePortfolioCategory(
                item.category || inferPortfolioCategory({ caption, platform })
              ),
            }
          })
          .filter((item) => item.url && item.platform)
          .slice(0, MAX_PORTFOLIO_VIDEOS)
      : []

    if (!fullName || !handle || !bio || !mainPlatform) {
      return NextResponse.json(
        { error: 'Full name, handle, bio, and main platform are required.' },
        { status: 400 }
      )
    }

    if (isReservedHandle(handle)) {
      return NextResponse.json(
        { error: 'That handle is reserved. Try a different one.' },
        { status: 409 }
      )
    }

    const [takenCreator] = await db
      .select({ id: creators.id })
      .from(creators)
      .where(and(ilike(creators.handle, handle), ne(creators.id, creator.id)))
      .limit(1)

    if (takenCreator) {
      return NextResponse.json(
        { error: 'That handle is already taken. Try a different one.' },
        { status: 409 }
      )
    }

    const previousAvatarUrl = creator.avatarUrl

    await db
      .update(creators)
      .set({
        displayName: fullName,
        handle,
        bio,
        avatarUrl,
        bookingUrl,
        ...(nicheTags[0] ? { niche: nicheTags[0] } : {}),
        updatedAt: new Date(),
      })
      .where(eq(creators.id, creator.id))

    const existingTags = await db
      .select({ id: creatorTags.id, tag: creatorTags.tag })
      .from(creatorTags)
      .where(eq(creatorTags.creatorId, creator.id))

    const managedTagPrefixes = [
      'handle:',
      'main_platform:',
      'followers:',
      'income:',
      'niche:',
      'intro_video:',
      'background:',
    ]
    const managedIds = existingTags
      .filter((t) => managedTagPrefixes.some((prefix) => t.tag.startsWith(prefix)))
      .map((t) => t.id)

    if (managedIds.length > 0) {
      await db.delete(creatorTags).where(inArray(creatorTags.id, managedIds))
    }

    const tagPayload = [
      `handle:${handle}`,
      `main_platform:${mainPlatform}`,
      ...(followerRange ? [`followers:${followerRange}`] : []),
      ...(incomeRange ? [`income:${incomeRange}`] : []),
      ...(introVideoUrl ? [`intro_video:${introVideoUrl}`] : []),
      `background:${backgroundStyle}`,
      ...nicheTags.map((tag) => `niche:${tag}`),
    ].map((tag) => ({ creatorId: creator.id, tag }))

    if (tagPayload.length > 0) {
      await db.insert(creatorTags).values(tagPayload)
    }

    if (Array.isArray(body.socials)) {
      await db.delete(creatorSocials).where(eq(creatorSocials.creatorId, creator.id))
      if (socials.length > 0) {
        await db.insert(creatorSocials).values(
          socials.map((social) => ({
            creatorId: creator.id,
            platform: social.platform,
            url: social.url,
          }))
        )
      }
    }

    await db.delete(portfolioItemsTable).where(eq(portfolioItemsTable.creatorId, creator.id))
    if (portfolioItems.length > 0) {
      await db.insert(portfolioItemsTable).values(
        portfolioItems.map((item, index) => ({
          creatorId: creator.id,
          url: item.url,
          videoUrl: item.url,
          platform: item.platform,
          category:
            item.category || inferPortfolioCategory({ caption: item.caption, platform: item.platform }),
          caption: item.caption || null,
          type: inferPortfolioType(item.url),
          thumbnailUrl: inferPortfolioThumbnail(item.url, item.platform),
          sortOrder: index,
        }))
      )
    }

    const rateCards = Array.isArray(body.rateCards) ? body.rateCards : []
    await db.delete(creatorRateCards).where(eq(creatorRateCards.creatorId, creator.id))
    const cleanedRateCards = rateCards
      .map((card, i) => ({
        creatorId: creator.id,
        rateName: String(card.rateName ?? card.rate_name ?? '').trim(),
        ratePrice: String(card.ratePrice ?? card.rate_price ?? '').trim(),
        rateDesc: String(card.rateDesc ?? card.rate_desc ?? '').trim(),
        sortOrder: i,
      }))
      .filter((row) => row.rateName || row.ratePrice || row.rateDesc)

    if (cleanedRateCards.length > 0) {
      await db.insert(creatorRateCards).values(cleanedRateCards)
    }

    const funFacts = Array.isArray(body.funFacts) ? body.funFacts : []
    await db.delete(creatorFunFacts).where(eq(creatorFunFacts.creatorId, creator.id))
    const cleanedFunFacts = funFacts
      .map((f, i) => ({
        creatorId: creator.id,
        fact: typeof f === 'string' ? f.trim() : String(f?.fact || '').trim(),
        sortOrder: i,
      }))
      .filter((row) => row.fact.length > 0)

    if (cleanedFunFacts.length > 0) {
      await db.insert(creatorFunFacts).values(cleanedFunFacts)
    }

    if (previousAvatarUrl && previousAvatarUrl !== avatarUrl && isVercelBlobUrl(previousAvatarUrl)) {
      await deletePublicFile(previousAvatarUrl).catch(() => undefined)
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update creator profile.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
