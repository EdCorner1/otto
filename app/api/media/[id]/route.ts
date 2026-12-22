import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, hasDatabaseUrl, mediaAssets } from '@/db'

export const runtime = 'nodejs'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params

  if (!UUID_REGEX.test(id) || !hasDatabaseUrl()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const [asset] = await db
    .select({
      contentType: mediaAssets.contentType,
      dataBase64: mediaAssets.dataBase64,
    })
    .from(mediaAssets)
    .where(eq(mediaAssets.id, id))
    .limit(1)

  if (!asset) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const buffer = Buffer.from(asset.dataBase64, 'base64')

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': asset.contentType || 'application/octet-stream',
      'Content-Length': String(buffer.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}
