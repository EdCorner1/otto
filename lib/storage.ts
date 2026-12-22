import { randomUUID } from 'node:crypto'
import { eq, inArray, or } from 'drizzle-orm'
import { db, mediaAssets } from '@/db'

export interface UploadPublicFileInput {
  pathname: string
  body: File | Blob | Buffer | ArrayBuffer | ReadableStream<Uint8Array> | string
  contentType?: string
  addRandomSuffix?: boolean
  cacheControlMaxAge?: number
}

export interface UploadedPublicFile {
  url: string
  downloadUrl: string
  pathname: string
  contentType: string
  contentDisposition: string
}

async function toBuffer(
  body: UploadPublicFileInput['body']
): Promise<Buffer> {
  if (Buffer.isBuffer(body)) return body
  if (typeof body === 'string') return Buffer.from(body, 'utf8')
  if (body instanceof ArrayBuffer) return Buffer.from(body)
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return Buffer.from(await body.arrayBuffer())
  }
  if (body && typeof (body as ReadableStream<Uint8Array>).getReader === 'function') {
    const reader = (body as ReadableStream<Uint8Array>).getReader()
    const chunks: Uint8Array[] = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) chunks.push(value)
    }
    return Buffer.concat(chunks.map((c) => Buffer.from(c)))
  }
  throw new Error('Unsupported upload body type')
}

function buildPathname(pathname: string, addRandomSuffix: boolean): string {
  const clean = pathname.replace(/^\/+/, '')
  if (!addRandomSuffix) return clean
  const dotIdx = clean.lastIndexOf('.')
  const suffix = randomUUID().slice(0, 8)
  if (dotIdx > 0) {
    return `${clean.slice(0, dotIdx)}-${suffix}${clean.slice(dotIdx)}`
  }
  return `${clean}-${suffix}`
}

function extractMediaId(urlOrPath: string): string | null {
  const match = urlOrPath.match(/\/api\/media\/([0-9a-f-]{36})/i)
  return match ? match[1] : null
}

/**
 * Stores uploaded media (avatars, logos, small assets) directly in Neon Postgres (`media_assets`)
 * and serves them via `/api/media/[id]` with immutable CDN caching — no separate blob vendor needed.
 */
export async function uploadPublicFile(
  input: UploadPublicFileInput
): Promise<UploadedPublicFile> {
  const buffer = await toBuffer(input.body)
  const cleanPathname = buildPathname(input.pathname, input.addRandomSuffix ?? true)
  const contentType = input.contentType || 'application/octet-stream'

  const [inserted] = await db
    .insert(mediaAssets)
    .values({
      pathname: cleanPathname,
      contentType,
      dataBase64: buffer.toString('base64'),
      sizeBytes: buffer.byteLength,
    })
    .onConflictDoUpdate({
      target: mediaAssets.pathname,
      set: {
        contentType,
        dataBase64: buffer.toString('base64'),
        sizeBytes: buffer.byteLength,
      },
    })
    .returning({ id: mediaAssets.id, pathname: mediaAssets.pathname })

  const url = `/api/media/${inserted.id}`

  return {
    url,
    downloadUrl: url,
    pathname: inserted.pathname,
    contentType,
    contentDisposition: 'inline',
  }
}

export async function deletePublicFile(urlOrUrls: string | string[]): Promise<void> {
  const items = Array.isArray(urlOrUrls)
    ? urlOrUrls.filter(Boolean)
    : [urlOrUrls].filter(Boolean)
  if (items.length === 0) return

  const ids: string[] = []
  const pathnames: string[] = []

  for (const item of items) {
    const id = extractMediaId(item)
    if (id) {
      ids.push(id)
    } else {
      pathnames.push(item.replace(/^\/+/, ''))
    }
  }

  if (ids.length > 0 && pathnames.length > 0) {
    await db
      .delete(mediaAssets)
      .where(or(inArray(mediaAssets.id, ids), inArray(mediaAssets.pathname, pathnames)))
  } else if (ids.length > 0) {
    await db.delete(mediaAssets).where(inArray(mediaAssets.id, ids))
  } else if (pathnames.length > 0) {
    await db.delete(mediaAssets).where(inArray(mediaAssets.pathname, pathnames))
  }
}
