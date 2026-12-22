const DEFAULT_CLOUDFLARE_STREAM_SUBDOMAIN = 'customer-hl0vh4j6c5g7f8bb'

export function getCloudflareAccountId(): string {
  return process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || ''
}

export function getCloudflareApiToken(): string {
  return process.env.CLOUDFLARE_API_TOKEN?.trim() || ''
}

export function getCloudflareStreamSubdomain(): string {
  return (
    process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_SUBDOMAIN?.trim() ||
    process.env.CLOUDFLARE_STREAM_SUBDOMAIN?.trim() ||
    DEFAULT_CLOUDFLARE_STREAM_SUBDOMAIN
  )
}

export const CLOUDFLARE_ACCOUNT_ID = getCloudflareAccountId()
export const CLOUDFLARE_API_TOKEN = getCloudflareApiToken()
export const CLOUDFLARE_STREAM_ZONE = process.env.CLOUDFLARE_STREAM_ZONE?.trim() || 'stream'
export const CLOUDFLARE_STREAM_SUBDOMAIN = getCloudflareStreamSubdomain()

/**
 * Build a Cloudflare Stream playback URL from a media ID.
 * The media ID is returned by the Cloudflare Stream API after upload.
 */
export function buildCloudflareStreamUrl(mediaId: string): string {
  return `https://${getCloudflareStreamSubdomain()}.playback.live-video.net/video/${mediaId}`
}

/**
 * Build a Cloudflare Stream iframe embed URL from a media ID.
 */
export function buildCloudflareIframeUrl(mediaId: string): string {
  return `https://${getCloudflareStreamSubdomain()}.cloudflarestream.com/${mediaId}/iframe`
}

/**
 * Extract the Cloudflare media ID from a full playback URL.
 * If already just an ID, returns it as-is.
 */
export function extractCloudflareMediaId(url: string): string | null {
  if (!url) return null
  // Already just an ID
  if (/^[a-f0-9]{32}$/i.test(url)) return url
  // Cloudflare Stream playback URL
  const match = url.match(/\/video\/([a-f0-9]{32})/i)
  if (match) return match[1]
  // Cloudflare Stream iframe/manifest URL
  const streamMatch = url.match(/cloudflarestream\.com\/([a-f0-9]{32})/i)
  if (streamMatch) return streamMatch[1]
  return null
}

/**
 * Build a thumbnail URL from a Cloudflare media ID.
 */
export function buildCloudflareThumbnailUrl(mediaId: string): string {
  return `https://${getCloudflareStreamSubdomain()}.cloudflarestream.com/${mediaId}/thumbnails/thumbnail.jpg`
}

/**
 * Detect if a URL is a Cloudflare Stream URL.
 */
export function isCloudflareStreamUrl(url: string): boolean {
  if (!url) return false
  const lower = url.toLowerCase()
  return (
    lower.includes('cloudflarestream.com') ||
    lower.includes('playback.live-video.net') ||
    lower.includes('videodelivery.net')
  )
}

/**
 * Infer platform from Cloudflare URL context.
 */
export function detectCloudflarePlatform(_url: string): string {
  return 'Cloudflare'
}
