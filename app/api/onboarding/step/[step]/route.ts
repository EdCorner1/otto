import { NextRequest, NextResponse } from 'next/server'
import { and, asc, eq, ilike, inArray, ne } from 'drizzle-orm'
import {
  brands,
  creatorFunFacts,
  creatorRateCards,
  creatorTags,
  creators,
  db,
  portfolioItems as portfolioItemsTable,
  user as userTable,
} from '@/db'
import { requireUser, UnauthorizedError, type SessionUser } from '@/lib/session'
import { isReservedHandle, normalizeHandleInput } from '@/lib/reserved-handles'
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

const TOTAL_STEPS = 5

type Role = 'creator' | 'brand'
type RouteContext = { params: Promise<{ step: string }> }

function clampStep(value: number) {
  if (!Number.isFinite(value)) return 1
  return Math.min(Math.max(Math.round(value), 1), TOTAL_STEPS)
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ')
}

function cleanOptional(value: unknown) {
  const text = cleanText(value)
  return text || null
}

function normalizeTag(value: string) {
  return cleanText(value).toLowerCase().replace(/\s+/g, '-')
}

function splitName(fullName: string) {
  const clean = cleanText(fullName)
  if (!clean) return { firstName: '', lastName: '' }
  const [firstName, ...rest] = clean.split(' ')
  return { firstName: firstName || '', lastName: rest.join(' ') }
}

function fallbackDisplayName(sessionUser: SessionUser) {
  const name = cleanText(sessionUser.name)
  if (name) return name
  const emailPrefix = cleanText((sessionUser.email || '').split('@')[0] || '')
  return emailPrefix || 'User'
}

function inferRole(dbUserRole: unknown, sessionRole: Role, bodyRole: unknown): Role {
  if (bodyRole === 'creator' || bodyRole === 'brand') return bodyRole
  if (dbUserRole === 'creator' || dbUserRole === 'brand') return dbUserRole
  return sessionRole === 'brand' ? 'brand' : 'creator'
}

async function ensureCreatorRow(
  sessionUser: SessionUser,
  displayName?: string,
  avatarUrl?: string | null
) {
  const [existing] = await db
    .select({
      id: creators.id,
      displayName: creators.displayName,
      avatarUrl: creators.avatarUrl,
    })
    .from(creators)
    .where(eq(creators.userId, sessionUser.id))
    .limit(1)

  const fallbackName = displayName || fallbackDisplayName(sessionUser)
  const fallbackAvatar = cleanOptional(avatarUrl ?? sessionUser.image)

  if (existing?.id) {
    const patch: Partial<typeof creators.$inferInsert> = {}
    if (fallbackName && !existing.displayName) patch.displayName = fallbackName
    if (fallbackAvatar && !existing.avatarUrl) patch.avatarUrl = fallbackAvatar

    if (Object.keys(patch).length > 0) {
      patch.updatedAt = new Date()
      await db.update(creators).set(patch).where(eq(creators.id, existing.id))
    }

    return existing.id
  }

  const [inserted] = await db
    .insert(creators)
    .values({
      userId: sessionUser.id,
      displayName: fallbackName,
      avatarUrl: fallbackAvatar,
      availability: 'open',
    })
    .returning({ id: creators.id })

  if (!inserted?.id) throw new Error('Could not create creator profile.')
  return inserted.id
}

async function ensureBrandRow(sessionUser: SessionUser, companyName?: string) {
  const [existing] = await db
    .select({ id: brands.id, companyName: brands.companyName })
    .from(brands)
    .where(eq(brands.userId, sessionUser.id))
    .limit(1)

  const fallbackCompany = cleanText(companyName || '') || fallbackDisplayName(sessionUser)

  if (existing?.id) {
    if (!existing.companyName && fallbackCompany) {
      await db
        .update(brands)
        .set({ companyName: fallbackCompany, updatedAt: new Date() })
        .where(eq(brands.id, existing.id))
    }
    return existing.id
  }

  const [inserted] = await db
    .insert(brands)
    .values({
      userId: sessionUser.id,
      companyName: fallbackCompany,
    })
    .returning({ id: brands.id })

  if (!inserted?.id) throw new Error('Could not create brand profile.')
  return inserted.id
}

async function isHandleTakenByAnotherUser(handle: string, userId: string) {
  const normalized = normalizeHandleInput(handle)
  if (!normalized) return false
  if (isReservedHandle(normalized)) return true

  const [directMatch] = await db
    .select({ userId: creators.userId })
    .from(creators)
    .where(and(ilike(creators.handle, normalized), ne(creators.userId, userId)))
    .limit(1)

  if (directMatch) return true

  const tagRows = await db
    .select({ creatorId: creatorTags.creatorId })
    .from(creatorTags)
    .where(eq(creatorTags.tag, `handle:${normalized}`))
    .limit(5)

  if (tagRows.length > 0) {
    const ids = tagRows.map((row) => row.creatorId)
    const owners = await db
      .select({ userId: creators.userId })
      .from(creators)
      .where(inArray(creators.id, ids))

    if (owners.some((owner) => owner.userId !== userId)) return true
  }

  return false
}

async function getCurrentRows(userId: string) {
  const [[creatorRow], [brandRow], [dbUser]] = await Promise.all([
    db
      .select({
        id: creators.id,
        handle: creators.handle,
        displayName: creators.displayName,
        avatarUrl: creators.avatarUrl,
        bio: creators.bio,
      })
      .from(creators)
      .where(eq(creators.userId, userId))
      .limit(1),
    db
      .select({
        id: brands.id,
        companyName: brands.companyName,
        bio: brands.bio,
        industry: brands.industry,
        website: brands.website,
        logoUrl: brands.logoUrl,
      })
      .from(brands)
      .where(eq(brands.userId, userId))
      .limit(1),
    db
      .select({
        id: userTable.id,
        name: userTable.name,
        email: userTable.email,
        image: userTable.image,
        role: userTable.role,
        onboardingStep: userTable.onboardingStep,
        onboardingCompleted: userTable.onboardingCompleted,
      })
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1),
  ])

  return {
    creator: creatorRow ?? null,
    brand: brandRow ?? null,
    user: dbUser ?? null,
  }
}

async function inferProgressStep(
  role: Role,
  rows: Awaited<ReturnType<typeof getCurrentRows>>
) {
  if (role === 'creator') {
    if (!rows.creator?.id) return 1

    let inferredStep = 2

    const [tags, portfolio] = await Promise.all([
      db
        .select({ tag: creatorTags.tag })
        .from(creatorTags)
        .where(eq(creatorTags.creatorId, rows.creator.id)),
      db
        .select({ url: portfolioItemsTable.url })
        .from(portfolioItemsTable)
        .where(eq(portfolioItemsTable.creatorId, rows.creator.id)),
    ])

    const hasHandle =
      Boolean(cleanText(rows.creator.handle)) ||
      tags.some((entry) => entry.tag.startsWith('handle:'))
    const hasStepThreeSignal =
      Boolean(cleanText(rows.creator.bio)) ||
      tags.some((entry) => {
        const tag = entry.tag
        return (
          tag.startsWith('main_platform:') ||
          tag.startsWith('followers:') ||
          tag.startsWith('niche:')
        )
      })

    if (hasHandle) inferredStep = 3
    if (hasStepThreeSignal) inferredStep = Math.max(inferredStep, 4)

    const validPortfolioCount = portfolio.filter((item) =>
      isRealPortfolioVideoUrl(cleanText(item.url))
    ).length

    if (validPortfolioCount >= MIN_PORTFOLIO_VIDEOS) inferredStep = 5

    return inferredStep
  }

  if (!rows.brand?.id) return 1

  let inferredStep = 2
  if (cleanText(rows.brand.companyName)) inferredStep = 3
  if (
    cleanText(rows.brand.bio) ||
    cleanText(rows.brand.industry) ||
    cleanText(rows.brand.website)
  ) {
    inferredStep = 4
  }

  return inferredStep
}

async function getCreatorSnapshot(creatorId: string, directHandle?: string | null) {
  const [tags, portfolio, rateCardsRows, funFactsRows] = await Promise.all([
    db
      .select({ tag: creatorTags.tag })
      .from(creatorTags)
      .where(eq(creatorTags.creatorId, creatorId)),
    db
      .select({
        url: portfolioItemsTable.url,
        platform: portfolioItemsTable.platform,
        caption: portfolioItemsTable.caption,
        category: portfolioItemsTable.category,
        thumbnailUrl: portfolioItemsTable.thumbnailUrl,
        sortOrder: portfolioItemsTable.sortOrder,
      })
      .from(portfolioItemsTable)
      .where(eq(portfolioItemsTable.creatorId, creatorId))
      .orderBy(asc(portfolioItemsTable.sortOrder)),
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

  const readSingle = (prefix: string) =>
    tags.find((entry) => entry.tag.startsWith(prefix))?.tag.slice(prefix.length).trim() || ''

  const nicheTags = tags
    .map((entry) => entry.tag)
    .filter((tag) => tag.startsWith('niche:'))
    .map((tag) => tag.slice('niche:'.length).trim())
    .filter(Boolean)

  return {
    handle: cleanText(directHandle) || readSingle('handle:'),
    mainPlatform: readSingle('main_platform:'),
    followerRange: readSingle('followers:'),
    nicheTags,
    portfolioItems: portfolio.slice(0, MAX_PORTFOLIO_VIDEOS).map((item) => ({
      url: item.url,
      platform: item.platform || '',
      caption: item.caption || '',
      category: normalizePortfolioCategory(item.category),
      thumbnailUrl: item.thumbnailUrl,
    })),
    rateCards: rateCardsRows.slice(0, 3).map((row) => ({
      rateName: cleanText(row.rateName),
      ratePrice: cleanText(row.ratePrice),
      rateDesc: cleanText(row.rateDesc),
    })),
    funFacts: funFactsRows
      .map((row) => cleanText(row.fact))
      .filter(Boolean)
      .slice(0, 3),
  }
}

function buildProgressResponse(input: {
  userId: string
  role: Role
  currentStep: number
  nextStep: number
  onboardingComplete: boolean
  creatorId?: string | null
  brandId?: string | null
  redirectTo?: string
  skipped?: boolean
  profile?: Record<string, unknown>
}) {
  const nextStep = clampStep(input.nextStep)
  const progress = Math.round((nextStep / TOTAL_STEPS) * 100)

  return NextResponse.json({
    ok: true,
    userId: input.userId,
    role: input.role,
    currentStep: clampStep(input.currentStep),
    nextStep,
    totalSteps: TOTAL_STEPS,
    progress,
    onboardingComplete: input.onboardingComplete,
    creatorId: input.creatorId || null,
    brandId: input.brandId || null,
    redirectTo: input.redirectTo || null,
    skipped: Boolean(input.skipped),
    profile: input.profile || null,
  })
}

export async function GET(request: NextRequest) {
  try {
    const sessionUser = await requireUser(request.headers)
    const rows = await getCurrentRows(sessionUser.id)

    const role = inferRole(rows.user?.role, sessionUser.role, null)
    const creatorId = rows.creator?.id || null
    const brandId = rows.brand?.id || null

    const dbStep = clampStep(rows.user?.onboardingStep ?? 1)
    const onboardingComplete = Boolean(rows.user?.onboardingCompleted)
    const inferredStep = await inferProgressStep(role, rows)

    const serverStep = onboardingComplete ? TOTAL_STEPS : Math.max(dbStep, inferredStep)

    const fullName = cleanText(
      rows.creator?.displayName || rows.user?.name || fallbackDisplayName(sessionUser)
    )
    const { firstName, lastName } = splitName(fullName)

    const creatorSnapshot = creatorId
      ? await getCreatorSnapshot(creatorId, rows.creator?.handle)
      : null

    const profile = {
      firstName,
      lastName,
      email: cleanText(rows.user?.email || sessionUser.email || ''),
      avatarUrl: cleanOptional(rows.creator?.avatarUrl || rows.user?.image || sessionUser.image),
      handle: cleanText(creatorSnapshot?.handle || rows.creator?.handle || ''),
      role,
      bio: cleanText(rows.creator?.bio || ''),
      nicheTags: creatorSnapshot?.nicheTags || [],
      mainPlatform: cleanText(creatorSnapshot?.mainPlatform || ''),
      followerRange: cleanText(creatorSnapshot?.followerRange || ''),
      portfolioItems: creatorSnapshot?.portfolioItems || [],
      rateCards: creatorSnapshot?.rateCards || [],
      funFacts: creatorSnapshot?.funFacts || [],
      companyName: cleanText(rows.brand?.companyName || ''),
      companyDescription: cleanText(rows.brand?.bio || ''),
      industry: cleanText(rows.brand?.industry || ''),
      website: cleanText(rows.brand?.website || ''),
      logoUrl: cleanOptional(rows.brand?.logoUrl),
      brandDestination: '/dashboard' as const,
    }

    return buildProgressResponse({
      userId: sessionUser.id,
      role,
      currentStep: serverStep,
      nextStep: serverStep,
      onboardingComplete,
      creatorId,
      brandId,
      redirectTo: onboardingComplete ? '/dashboard' : undefined,
      profile,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not load onboarding progress.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireUser(request.headers)
    const { step: rawStep } = await context.params
    const requestedStep = clampStep(Number(rawStep || 1))
    const body = await request.json().catch(() => ({}))

    const rowsBefore = await getCurrentRows(sessionUser.id)
    const role = inferRole(rowsBefore.user?.role, sessionUser.role, body?.role)

    const dbStep = clampStep(rowsBefore.user?.onboardingStep ?? 1)
    const onboardingComplete = Boolean(rowsBefore.user?.onboardingCompleted)
    const inferredStep = await inferProgressStep(role, rowsBefore)
    const currentStep = onboardingComplete ? TOTAL_STEPS : Math.max(dbStep, inferredStep)

    if (onboardingComplete) {
      return buildProgressResponse({
        userId: sessionUser.id,
        role,
        currentStep,
        nextStep: TOTAL_STEPS,
        onboardingComplete: true,
        creatorId: rowsBefore.creator?.id,
        brandId: rowsBefore.brand?.id,
        redirectTo: '/dashboard',
      })
    }

    if (requestedStep > currentStep) {
      return NextResponse.json(
        { error: `Complete step ${currentStep} before moving on.` },
        { status: 409 }
      )
    }

    let nextStep = Math.max(currentStep, Math.min(requestedStep + 1, TOTAL_STEPS))
    let creatorId = rowsBefore.creator?.id || null
    let brandId = rowsBefore.brand?.id || null
    let redirectTo: string | undefined

    if (requestedStep === 1) {
      await db
        .update(userTable)
        .set({ role, updatedAt: new Date() })
        .where(eq(userTable.id, sessionUser.id))

      if (role === 'creator') {
        creatorId = await ensureCreatorRow(sessionUser)
      } else {
        brandId = await ensureBrandRow(sessionUser)
      }

      nextStep = Math.max(currentStep, 2)
    }

    if (requestedStep === 2) {
      const firstName = cleanText(body?.firstName)
      const lastName = cleanText(body?.lastName)
      const avatarUrl = cleanOptional(body?.avatarUrl)
      const handle = normalizeHandleInput(String(body?.handle || ''))
      const displayName = cleanText(`${firstName} ${lastName}`) || fallbackDisplayName(sessionUser)

      await db
        .update(userTable)
        .set({
          role,
          name: displayName,
          ...(avatarUrl ? { image: avatarUrl } : {}),
          updatedAt: new Date(),
        })
        .where(eq(userTable.id, sessionUser.id))

      if (role === 'creator') {
        if (handle) {
          const taken = await isHandleTakenByAnotherUser(handle, sessionUser.id)
          if (taken) {
            return NextResponse.json(
              { error: 'That handle is already taken or reserved. Try a different one.' },
              { status: 409 }
            )
          }
        }

        creatorId = await ensureCreatorRow(sessionUser, displayName, avatarUrl)
        await db
          .update(creators)
          .set({
            displayName,
            avatarUrl,
            ...(handle ? { handle } : {}),
            updatedAt: new Date(),
          })
          .where(eq(creators.id, creatorId))
      } else {
        brandId = await ensureBrandRow(sessionUser, displayName)
      }

      nextStep = Math.max(currentStep, 3)
    }

    if (requestedStep === 3) {
      if (role === 'creator') {
        creatorId = await ensureCreatorRow(sessionUser)

        const bio = cleanText(body?.bio).slice(0, 280)
        const mainPlatform = normalizeTag(body?.mainPlatform || 'tiktok')
        const followerRange = cleanText(body?.followerRange)
        const handle = normalizeHandleInput(
          String(body?.handle || rowsBefore.creator?.handle || '')
        )
        const nicheTags: string[] = Array.isArray(body?.nicheTags)
          ? body.nicheTags
              .map((tag: unknown) => cleanText(tag))
              .filter(Boolean)
              .slice(0, 10)
          : []

        if (handle) {
          const taken = await isHandleTakenByAnotherUser(handle, sessionUser.id)
          if (taken) {
            return NextResponse.json(
              { error: 'That handle is already taken or reserved. Try a different one.' },
              { status: 409 }
            )
          }
        }

        await db
          .update(creators)
          .set({
            bio,
            ...(handle ? { handle } : {}),
            ...(nicheTags[0] ? { niche: nicheTags[0] } : {}),
            updatedAt: new Date(),
          })
          .where(eq(creators.id, creatorId))

        const existingTags = await db
          .select({ id: creatorTags.id, tag: creatorTags.tag })
          .from(creatorTags)
          .where(eq(creatorTags.creatorId, creatorId))

        const managedPrefixes = ['handle:', 'main_platform:', 'followers:', 'niche:']
        const managedTagIds = existingTags
          .filter((row) => managedPrefixes.some((prefix) => row.tag.startsWith(prefix)))
          .map((row) => row.id)

        if (managedTagIds.length > 0) {
          await db.delete(creatorTags).where(inArray(creatorTags.id, managedTagIds))
        }

        const tagsToInsert = [
          ...(handle ? [`handle:${handle}`] : []),
          ...(mainPlatform ? [`main_platform:${mainPlatform}`] : []),
          ...(followerRange ? [`followers:${followerRange}`] : []),
          ...nicheTags.map((tag) => `niche:${tag}`),
        ].map((tag) => ({ creatorId: creatorId as string, tag }))

        if (tagsToInsert.length > 0) {
          await db.insert(creatorTags).values(tagsToInsert)
        }
      } else {
        brandId = await ensureBrandRow(sessionUser, body?.companyName)

        const companyName = cleanText(body?.companyName) || fallbackDisplayName(sessionUser)
        const companyDescription = cleanOptional(body?.companyDescription)
        const industry = cleanOptional(body?.industry)
        const website = cleanOptional(body?.website)

        await db
          .update(brands)
          .set({
            companyName,
            bio: companyDescription,
            industry,
            website,
            updatedAt: new Date(),
          })
          .where(eq(brands.id, brandId))
      }

      nextStep = Math.max(currentStep, 4)
    }

    if (requestedStep === 4) {
      if (role === 'creator') {
        creatorId = await ensureCreatorRow(sessionUser)

        const portfolioItems = Array.isArray(body?.portfolioItems)
          ? body.portfolioItems
              .map((item: unknown) => {
                const row = item as {
                  url?: string
                  platform?: string
                  caption?: string
                  category?: string
                }
                const url = cleanText(row?.url)
                const platform = detectPortfolioPlatform(url, row?.platform || body?.mainPlatform)
                const caption = cleanOptional(row?.caption)
                const category = normalizePortfolioCategory(row?.category)
                return { url, platform, caption, category }
              })
              .filter((item: { url: string }) => Boolean(item.url))
              .slice(0, MAX_PORTFOLIO_VIDEOS)
          : []

        const rateCards = Array.isArray(body?.rateCards)
          ? body.rateCards
              .map((item: unknown) => {
                const row = item as {
                  rateName?: string
                  ratePrice?: string
                  rateDesc?: string
                }
                return {
                  rateName: cleanText(row?.rateName),
                  ratePrice: cleanText(row?.ratePrice),
                  rateDesc: cleanText(row?.rateDesc),
                }
              })
              .filter(
                (item: { rateName: string; ratePrice: string; rateDesc: string }) =>
                  item.rateName || item.ratePrice || item.rateDesc
              )
              .slice(0, 3)
          : []

        const funFacts = Array.isArray(body?.funFacts)
          ? body.funFacts
              .map((fact: unknown) => cleanText(String(fact || '')))
              .filter(Boolean)
              .slice(0, 3)
          : []

        const validPortfolioCount = portfolioItems.filter((item: { url: string }) =>
          isRealPortfolioVideoUrl(item.url)
        ).length

        if (
          validPortfolioCount < MIN_PORTFOLIO_VIDEOS ||
          portfolioItems.length > MAX_PORTFOLIO_VIDEOS
        ) {
          return NextResponse.json(
            {
              error: `Add between ${MIN_PORTFOLIO_VIDEOS} and ${MAX_PORTFOLIO_VIDEOS} valid portfolio videos before continuing.`,
            },
            { status: 400 }
          )
        }

        await db.delete(portfolioItemsTable).where(eq(portfolioItemsTable.creatorId, creatorId))

        if (portfolioItems.length > 0) {
          await db.insert(portfolioItemsTable).values(
            portfolioItems.map(
              (
                item: { url: string; platform: string; caption: string | null; category: string },
                index: number
              ) => ({
                creatorId: creatorId as string,
                url: item.url,
                videoUrl: item.url,
                platform: item.platform,
                category:
                  item.category ||
                  inferPortfolioCategory({ caption: item.caption, platform: item.platform }),
                caption: item.caption,
                type: inferPortfolioType(item.url),
                thumbnailUrl: inferPortfolioThumbnail(item.url, item.platform),
                sortOrder: index,
              })
            )
          )
        }

        await db.delete(creatorRateCards).where(eq(creatorRateCards.creatorId, creatorId))
        if (rateCards.length > 0) {
          await db.insert(creatorRateCards).values(
            rateCards.map(
              (
                item: { rateName: string; ratePrice: string; rateDesc: string },
                index: number
              ) => ({
                creatorId: creatorId as string,
                rateName: item.rateName,
                ratePrice: item.ratePrice,
                rateDesc: item.rateDesc,
                sortOrder: index,
              })
            )
          )
        }

        await db.delete(creatorFunFacts).where(eq(creatorFunFacts.creatorId, creatorId))
        if (funFacts.length > 0) {
          await db.insert(creatorFunFacts).values(
            funFacts.map((fact: string, index: number) => ({
              creatorId: creatorId as string,
              fact,
              sortOrder: index,
            }))
          )
        }
      } else {
        brandId = await ensureBrandRow(sessionUser)
      }

      nextStep = Math.max(currentStep, 5)
    }

    if (requestedStep === 5) {
      let displayHandle = normalizeHandleInput(
        String(body?.handle || rowsBefore.creator?.handle || '')
      )

      if (role === 'creator') {
        creatorId = await ensureCreatorRow(sessionUser)

        const savedPortfolio = await db
          .select({ url: portfolioItemsTable.url })
          .from(portfolioItemsTable)
          .where(eq(portfolioItemsTable.creatorId, creatorId))

        const validPortfolioCount = savedPortfolio.filter((item) =>
          isRealPortfolioVideoUrl(cleanText(item.url))
        ).length

        if (validPortfolioCount < MIN_PORTFOLIO_VIDEOS) {
          return NextResponse.json(
            {
              error: `Add at least ${MIN_PORTFOLIO_VIDEOS} valid portfolio videos before finishing onboarding.`,
            },
            { status: 400 }
          )
        }

        if (displayHandle) {
          const taken = await isHandleTakenByAnotherUser(displayHandle, sessionUser.id)
          if (taken) {
            return NextResponse.json(
              { error: 'That handle is already taken or reserved. Try a different one.' },
              { status: 409 }
            )
          }

          await db
            .update(creators)
            .set({ handle: displayHandle, updatedAt: new Date() })
            .where(eq(creators.id, creatorId))
        }
      } else {
        brandId = await ensureBrandRow(sessionUser)
        displayHandle = ''
      }

      await db
        .update(userTable)
        .set({
          role,
          onboardingCompleted: true,
          onboardingStep: TOTAL_STEPS,
          updatedAt: new Date(),
        })
        .where(eq(userTable.id, sessionUser.id))

      const publicProfilePath = displayHandle ? `/${displayHandle}` : '/dashboard'
      redirectTo =
        role === 'brand'
          ? cleanText(body?.brandDestination) === '/jobs/new'
            ? '/jobs/new?onboarding=brand&next=brief'
            : '/dashboard?onboarding=brand'
          : `/dashboard?onboarding=creator&profile=${encodeURIComponent(
              `https://ottougc.com${publicProfilePath}`
            )}&handle=${encodeURIComponent(displayHandle)}`

      return buildProgressResponse({
        userId: sessionUser.id,
        role,
        currentStep,
        nextStep: TOTAL_STEPS,
        onboardingComplete: true,
        creatorId,
        brandId,
        redirectTo,
      })
    }

    await db
      .update(userTable)
      .set({
        role,
        onboardingCompleted: false,
        onboardingStep: nextStep,
        updatedAt: new Date(),
      })
      .where(eq(userTable.id, sessionUser.id))

    return buildProgressResponse({
      userId: sessionUser.id,
      role,
      currentStep,
      nextStep,
      onboardingComplete: false,
      creatorId,
      brandId,
      redirectTo,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not save onboarding step.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
