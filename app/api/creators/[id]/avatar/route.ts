import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { creators, db } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { uploadPublicFile } from '@/lib/storage'

export const runtime = 'nodejs'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

type RouteContext = { params: Promise<{ id: string }> }

function extensionForFile(file: File) {
  const fromName = file.name.split('.').pop()?.trim().toLowerCase()
  if (fromName && /^[a-z0-9]+$/.test(fromName)) return fromName

  if (file.type === 'image/jpeg') return 'jpg'
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  if (file.type === 'image/gif') return 'gif'
  if (file.type === 'image/avif') return 'avif'
  return 'bin'
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireUser(request.headers)
    const { id } = await context.params

    const formData = await request.formData()
    const fileValue = formData.get('file')
    if (!(fileValue instanceof File)) {
      return NextResponse.json({ error: 'Profile photo file is required.' }, { status: 400 })
    }

    if (!ALLOWED_TYPES.has(fileValue.type)) {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 })
    }

    if (fileValue.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Profile photo must be 5MB or smaller.' }, { status: 400 })
    }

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

    const extension = extensionForFile(fileValue)
    const pathname = `avatars/${creator.userId}/${randomUUID()}.${extension}`

    const uploaded = await uploadPublicFile({
      pathname,
      body: fileValue,
      contentType: fileValue.type,
      addRandomSuffix: false,
      cacheControlMaxAge: 3600,
    })

    return NextResponse.json({
      ok: true,
      avatarUrl: uploaded.url,
      previousAvatarUrl: typeof creator.avatarUrl === 'string' ? creator.avatarUrl : null,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not upload profile photo.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
