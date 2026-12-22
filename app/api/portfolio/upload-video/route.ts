import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { creators, db, portfolioItems } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { uploadPublicFile } from '@/lib/storage'
import {
  DIRECT_VIDEO_PLATFORM,
  MAX_PORTFOLIO_VIDEOS,
  MAX_VIDEO_SIZE_BYTES,
  PORTFOLIO_VIDEO_BUCKET,
  detectPortfolioPlatform,
  formatVideoTitleFromFilename,
  inferPortfolioThumbnail,
} from '@/lib/portfolio-media'

export const runtime = 'nodejs'

const ALLOWED_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
const ALLOWED_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'm4v'])

function extensionForFile(file: File) {
  const fromName = file.name.split('.').pop()?.trim().toLowerCase()
  if (fromName && ALLOWED_EXTENSIONS.has(fromName)) return fromName

  if (file.type === 'video/mp4') return 'mp4'
  if (file.type === 'video/quicktime') return 'mov'
  if (file.type === 'video/webm') return 'webm'
  if (file.type === 'video/x-m4v') return 'm4v'
  return null
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await requireUser(request.headers)

    const formData = await request.formData()
    const creatorId = String(formData.get('creatorId') || '').trim()
    const fileValue = formData.get('file')

    if (!creatorId) {
      return NextResponse.json({ error: 'Creator ID is required.' }, { status: 400 })
    }

    if (!(fileValue instanceof File)) {
      return NextResponse.json({ error: 'Video file is required.' }, { status: 400 })
    }

    const extension = extensionForFile(fileValue)
    if (
      !extension ||
      (!ALLOWED_TYPES.has(fileValue.type) && fileValue.type !== 'application/octet-stream')
    ) {
      return NextResponse.json(
        { error: 'Unsupported video type. Upload MP4, MOV, or WebM.' },
        { status: 400 }
      )
    }

    if (fileValue.size > MAX_VIDEO_SIZE_BYTES) {
      return NextResponse.json(
        { error: `Video must be ${Math.round(MAX_VIDEO_SIZE_BYTES / 1024 / 1024)}MB or smaller.` },
        { status: 400 }
      )
    }

    const [creator] = await db
      .select({ id: creators.id, userId: creators.userId })
      .from(creators)
      .where(eq(creators.id, creatorId))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ error: 'Creator not found.' }, { status: 404 })
    }

    if (creator.userId !== sessionUser.id) {
      return NextResponse.json(
        { error: 'You can only upload videos to your own profile.' },
        { status: 403 }
      )
    }

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(portfolioItems)
      .where(eq(portfolioItems.creatorId, creatorId))

    if ((countRow?.count ?? 0) >= MAX_PORTFOLIO_VIDEOS) {
      return NextResponse.json(
        { error: `You can only add up to ${MAX_PORTFOLIO_VIDEOS} portfolio videos.` },
        { status: 400 }
      )
    }

    const pathname = `${PORTFOLIO_VIDEO_BUCKET}/creators/${creatorId}/${randomUUID()}.${extension}`
    const uploaded = await uploadPublicFile({
      pathname,
      body: fileValue,
      contentType: fileValue.type || `video/${extension}`,
      addRandomSuffix: false,
      cacheControlMaxAge: 3600,
    })

    const publicUrl = uploaded.url
    const title = formatVideoTitleFromFilename(fileValue.name)
    const platform = detectPortfolioPlatform(publicUrl, DIRECT_VIDEO_PLATFORM)

    return NextResponse.json({
      ok: true,
      videoUrl: publicUrl,
      title,
      platform,
      thumbnailUrl: inferPortfolioThumbnail(publicUrl, platform),
      filePath: uploaded.pathname,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not upload video.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
