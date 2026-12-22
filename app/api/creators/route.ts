import { NextRequest, NextResponse } from 'next/server'
import { eq, inArray } from 'drizzle-orm'
import {
  creators,
  creatorSocials,
  creatorTags,
  db,
  hasDatabaseUrl,
  portfolioItems,
  user,
} from '@/db'

export const runtime = 'nodejs'

type CreatorRow = {
  id: string
  userId: string
  handle: string | null
  displayName: string | null
  headline: string | null
  bio: string | null
  avatarUrl: string | null
  availability: string | null
  skills: string[] | null
  profileViews: number
  createdAt: Date
  updatedAt: Date
  socials: Array<{ platform: string; url: string }>
  tags: Array<{ tag: string }>
  portfolioItems: Array<{
    id: string
    thumbnailUrl: string | null
    url: string
    type: string
    createdAt: Date
    sortOrder: number
  }>
}

type CreatorPayload = {
  id: string
  userId: string
  name: string
  handle: string
  avatarUrl: string | null
  headline: string | null
  bio: string | null
  availability: string | null
  skills: string[]
  socials: Array<{ platform: string; url: string }>
  mainPlatform: string
  followerRange: string
  incomeLevel: string
  contentTypes: string[]
  nicheTags: string[]
  topPortfolioThumbnail: string | null
  profileViews: number
  createdAt: string
  updatedAt: string | null
}

function normalize(value: string | null | undefined) {
  return (value || '').trim().toLowerCase()
}

function parseTags(tags: Array<{ tag: string }> | undefined) {
  const safeTags = (tags || []).map((entry) => entry.tag || '').filter(Boolean)

  const readSingle = (prefixes: string[]) => {
    for (const prefix of prefixes) {
      const match = safeTags.find((tag) => tag.toLowerCase().startsWith(prefix))
      if (match) return match.slice(prefix.length).trim()
    }
    return ''
  }

  const readMulti = (prefixes: string[]) => {
    const values = safeTags
      .flatMap((tag) => {
        const normalized = tag.toLowerCase()
        const prefix = prefixes.find((candidate) => normalized.startsWith(candidate))
        if (!prefix) return [] as string[]
        const value = tag.slice(prefix.length).trim()
        return value ? [value] : []
      })
      .filter(Boolean)

    return Array.from(new Set(values))
  }

  return {
    handle: readSingle(['handle:']),
    headline: readSingle(['headline:']),
    mainPlatform: normalize(readSingle(['main_platform:', 'platform:'])),
    followerRange: readSingle(['followers:', 'follower_range:', 'reach:']),
    incomeLevel: readSingle(['income:', 'income_level:']),
    nicheTags: readMulti(['niche:']),
    contentTypes: readMulti(['content_type:', 'content:', 'type:']),
    skills: readMulti(['skill:']),
  }
}

function inferMainPlatform(
  explicitPlatform: string,
  socials: Array<{ platform: string }> | undefined
) {
  if (explicitPlatform) return explicitPlatform
  const firstKnown = (socials || [])
    .map((social) => normalize(social.platform))
    .find((platform) => ['tiktok', 'instagram', 'youtube'].includes(platform))
  return firstKnown || ''
}

function followerRangeScore(range: string) {
  const value = normalize(range)
  const scores: Record<string, number> = {
    '< 1k': 1,
    '1k – 10k': 2,
    '1k - 10k': 2,
    '1k – 50k': 3,
    '1k - 50k': 3,
    '10k – 50k': 4,
    '10k - 50k': 4,
    '50k – 250k': 5,
    '50k - 250k': 5,
    '50k – 500k': 6,
    '50k - 500k': 6,
    '250k – 500k': 7,
    '250k - 500k': 7,
    '500k +': 8,
    '500k+': 8,
    '1m +': 9,
    '1m+': 9,
  }
  return scores[value] || 0
}

function creatorFromRow(row: CreatorRow): CreatorPayload {
  const tags = parseTags(row.tags)
  const sortedPortfolio = [...row.portfolioItems].sort((a, b) => {
    const sortA = a.sortOrder ?? 9999
    const sortB = b.sortOrder ?? 9999
    if (sortA !== sortB) return sortA - sortB
    return b.createdAt.getTime() - a.createdAt.getTime()
  })

  const topItem = sortedPortfolio[0]
  const topThumbnail = topItem?.thumbnailUrl || (topItem?.type === 'image' ? topItem.url : null)

  const combinedSkills =
    row.skills && row.skills.length > 0 ? row.skills : tags.skills

  return {
    id: row.id,
    userId: row.userId,
    name: row.displayName || 'Creator',
    handle: tags.handle || row.handle || '',
    avatarUrl: row.avatarUrl,
    headline: row.headline || tags.headline || null,
    bio: row.bio || null,
    availability: row.availability || null,
    skills: combinedSkills,
    socials: row.socials,
    mainPlatform: inferMainPlatform(tags.mainPlatform, row.socials),
    followerRange: tags.followerRange,
    incomeLevel: tags.incomeLevel,
    contentTypes: tags.contentTypes,
    nicheTags: tags.nicheTags,
    topPortfolioThumbnail: topThumbnail,
    profileViews: row.profileViews || 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const platform = normalize(searchParams.get('platform'))
    const followerRange = normalize(searchParams.get('follower_range'))
    const niche = normalize(searchParams.get('niche'))
    const contentType = normalize(searchParams.get('content_type'))
    const incomeLevel = normalize(searchParams.get('income_level'))
    const query = (searchParams.get('q') || '').trim().toLowerCase()
    const sort = normalize(searchParams.get('sort')) || 'newest'

    const page = Math.max(1, Number(searchParams.get('page') || '1') || 1)
    const pageSize = Math.max(1, Math.min(50, Number(searchParams.get('page_size') || '12') || 12))

    if (!hasDatabaseUrl()) {
      return NextResponse.json({ creators: [], total: 0, page, pageSize, totalPages: 0 })
    }

    const creatorUsers = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.role, 'creator'))

    const creatorUserIds = creatorUsers.map((entry) => entry.id)

    if (!creatorUserIds.length) {
      return NextResponse.json({ creators: [], total: 0, page, pageSize, totalPages: 0 })
    }

    const baseCreators = await db
      .select({
        id: creators.id,
        userId: creators.userId,
        handle: creators.handle,
        displayName: creators.displayName,
        headline: creators.headline,
        bio: creators.bio,
        avatarUrl: creators.avatarUrl,
        availability: creators.availability,
        skills: creators.skills,
        profileViews: creators.profileViews,
        createdAt: creators.createdAt,
        updatedAt: creators.updatedAt,
      })
      .from(creators)
      .where(inArray(creators.userId, creatorUserIds))

    if (!baseCreators.length) {
      return NextResponse.json({ creators: [], total: 0, page, pageSize, totalPages: 0 })
    }

    const creatorIds = baseCreators.map((c) => c.id)

    const [socialRows, tagRows, portfolioRows] = await Promise.all([
      db
        .select({
          creatorId: creatorSocials.creatorId,
          platform: creatorSocials.platform,
          url: creatorSocials.url,
        })
        .from(creatorSocials)
        .where(inArray(creatorSocials.creatorId, creatorIds)),
      db
        .select({
          creatorId: creatorTags.creatorId,
          tag: creatorTags.tag,
        })
        .from(creatorTags)
        .where(inArray(creatorTags.creatorId, creatorIds)),
      db
        .select({
          id: portfolioItems.id,
          creatorId: portfolioItems.creatorId,
          thumbnailUrl: portfolioItems.thumbnailUrl,
          url: portfolioItems.url,
          type: portfolioItems.type,
          createdAt: portfolioItems.createdAt,
          sortOrder: portfolioItems.sortOrder,
        })
        .from(portfolioItems)
        .where(inArray(portfolioItems.creatorId, creatorIds)),
    ])

    const socialsByCreator = new Map<string, Array<{ platform: string; url: string }>>()
    for (const row of socialRows) {
      const list = socialsByCreator.get(row.creatorId) || []
      list.push({ platform: row.platform, url: row.url })
      socialsByCreator.set(row.creatorId, list)
    }

    const tagsByCreator = new Map<string, Array<{ tag: string }>>()
    for (const row of tagRows) {
      const list = tagsByCreator.get(row.creatorId) || []
      list.push({ tag: row.tag })
      tagsByCreator.set(row.creatorId, list)
    }

    const portfolioByCreator = new Map<
      string,
      Array<{
        id: string
        thumbnailUrl: string | null
        url: string
        type: string
        createdAt: Date
        sortOrder: number
      }>
    >()
    for (const row of portfolioRows) {
      const list = portfolioByCreator.get(row.creatorId) || []
      list.push({
        id: row.id,
        thumbnailUrl: row.thumbnailUrl,
        url: row.url,
        type: row.type,
        createdAt: row.createdAt,
        sortOrder: row.sortOrder,
      })
      portfolioByCreator.set(row.creatorId, list)
    }

    const creatorRows: CreatorRow[] = baseCreators.map((c) => ({
      ...c,
      socials: socialsByCreator.get(c.id) || [],
      tags: tagsByCreator.get(c.id) || [],
      portfolioItems: portfolioByCreator.get(c.id) || [],
    }))

    const normalizedCreators = creatorRows.map(creatorFromRow)

    const filtered = normalizedCreators.filter((creator) => {
      if (platform && normalize(creator.mainPlatform) !== platform) return false
      if (followerRange && normalize(creator.followerRange) !== followerRange) return false
      if (niche && !creator.nicheTags.some((tag) => normalize(tag) === niche)) return false
      if (contentType && !creator.contentTypes.some((type) => normalize(type) === contentType)) return false
      if (incomeLevel && normalize(creator.incomeLevel) !== incomeLevel) return false

      if (query) {
        const haystack = [
          creator.name,
          creator.handle,
          creator.headline || '',
          creator.bio || '',
          creator.nicheTags.join(' '),
          creator.skills.join(' '),
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(query)) return false
      }

      return true
    })

    filtered.sort((a, b) => {
      if (sort === 'most_active') {
        if (b.profileViews !== a.profileViews) return b.profileViews - a.profileViews
        return (
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
        )
      }

      if (sort === 'highest_follower_range') {
        const followerDelta =
          followerRangeScore(b.followerRange) - followerRangeScore(a.followerRange)
        if (followerDelta !== 0) return followerDelta
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      }

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })

    const total = filtered.length
    const totalPages = Math.ceil(total / pageSize)
    const start = (page - 1) * pageSize
    const end = start + pageSize
    const paginated = filtered.slice(start, end)

    return NextResponse.json({
      creators: paginated,
      total,
      page,
      pageSize,
      totalPages,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not fetch creators.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
