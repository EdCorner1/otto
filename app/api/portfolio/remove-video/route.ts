import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { creators, db } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { deletePublicFile } from '@/lib/storage'
import { isVercelBlobUrl } from '@/lib/portfolio-media'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  try {
    const sessionUser = await requireUser(request.headers)

    const body = (await request.json()) as { creatorId?: string; videoUrl?: string }
    const creatorId = String(body.creatorId || '').trim()
    const videoUrl = String(body.videoUrl || '').trim()

    if (!creatorId || !videoUrl) {
      return NextResponse.json(
        { error: 'Creator ID and video URL are required.' },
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
        { error: 'You can only remove videos from your own profile.' },
        { status: 403 }
      )
    }

    if (!isVercelBlobUrl(videoUrl)) {
      return NextResponse.json({ ok: true, removed: false })
    }

    try {
      await deletePublicFile(videoUrl)
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : ''
      if (!msg.includes('not found')) {
        throw err
      }
    }

    return NextResponse.json({ ok: true, removed: true })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not remove video.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
