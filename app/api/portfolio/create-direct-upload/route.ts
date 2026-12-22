import { NextRequest, NextResponse } from 'next/server'
import { eq, sql } from 'drizzle-orm'
import { creators, db, portfolioItems } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import {
  buildCloudflareStreamUrl,
  buildCloudflareThumbnailUrl,
  getCloudflareAccountId,
  getCloudflareApiToken,
} from '@/lib/cloudflare-media'
import { MAX_PORTFOLIO_VIDEOS, MAX_VIDEO_SIZE_BYTES } from '@/lib/portfolio-media'

export const runtime = 'nodejs'

const ALLOWED_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
const ALLOWED_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'm4v'])

function isAllowedVideo(input: { fileName?: string; fileType?: string }) {
  const extension = input.fileName?.split('.').pop()?.trim().toLowerCase()
  return Boolean(
    (input.fileType && ALLOWED_TYPES.has(input.fileType)) ||
      (extension && ALLOWED_EXTENSIONS.has(extension))
  )
}

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await requireUser(request.headers)

    const body = (await request.json().catch(() => null)) as {
      creatorId?: string
      fileName?: string
      fileType?: string
      fileSize?: number
    } | null

    const creatorId = String(body?.creatorId || '').trim()
    const fileName = String(body?.fileName || '').trim()
    const fileType = String(body?.fileType || '').trim()
    const fileSize = Number(body?.fileSize || 0)

    if (!creatorId) return NextResponse.json({ error: 'Creator ID is required.' }, { status: 400 })
    if (!fileName) return NextResponse.json({ error: 'File name is required.' }, { status: 400 })
    if (!isAllowedVideo({ fileName, fileType })) {
      return NextResponse.json(
        { error: 'Unsupported video type. Upload MP4, MOV, WebM, or M4V.' },
        { status: 400 }
      )
    }
    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return NextResponse.json({ error: 'File size is required.' }, { status: 400 })
    }
    if (fileSize > MAX_VIDEO_SIZE_BYTES) {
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

    const accountId = getCloudflareAccountId()
    const apiToken = getCloudflareApiToken()

    if (!accountId || !apiToken) {
      return NextResponse.json(
        { error: 'Cloudflare Stream uploads are not configured.' },
        { status: 503 }
      )
    }

    const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString()
    const cloudflareResponse = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          maxDurationSeconds: 600,
          expiry,
          meta: {
            creatorId,
            fileName,
            source: 'otto-portfolio',
          },
        }),
      }
    )

    const cloudflareData = await cloudflareResponse.json()
    if (!cloudflareResponse.ok || !cloudflareData.success) {
      const message =
        cloudflareData.errors?.[0]?.message ||
        cloudflareData.message ||
        'Could not create upload URL.'
      return NextResponse.json({ error: message }, { status: 500 })
    }

    const mediaId = cloudflareData.result?.uid
    const uploadUrl = cloudflareData.result?.uploadURL
    if (!mediaId || !uploadUrl) {
      return NextResponse.json(
        { error: 'Cloudflare did not return an upload URL.' },
        { status: 500 }
      )
    }

    const title = fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')

    return NextResponse.json({
      ok: true,
      uploadUrl,
      mediaId,
      videoUrl: buildCloudflareStreamUrl(mediaId),
      thumbnailUrl: buildCloudflareThumbnailUrl(mediaId),
      platform: 'Cloudflare',
      title,
      expiresAt: expiry,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not create upload URL.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
