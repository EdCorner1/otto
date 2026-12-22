import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PortfolioPageClient from './PortfolioPageClient'
import { getPublicCreatorPortfolioByHandle } from '@/lib/public-creator-portfolio'
import { isReservedHandle, normalizeHandleInput } from '@/lib/reserved-handles'
import { getCurrentUser } from '@/lib/session'

type RouteContext = { params: Promise<{ handle: string }> }

function buildCanonicalUrl(handle: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || 'https://ottougc.com'
  return `${base.replace(/\/$/, '')}/${handle}`
}

export async function generateMetadata({ params }: RouteContext): Promise<Metadata> {
  const { handle } = await params
  const normalizedHandle = normalizeHandleInput(handle)

  if (!normalizedHandle || isReservedHandle(normalizedHandle)) {
    return {}
  }

  const portfolio = await getPublicCreatorPortfolioByHandle(normalizedHandle)
  if (!portfolio) {
    return {
      title: 'Creator not found',
      robots: { index: false, follow: false },
    }
  }

  const canonical = buildCanonicalUrl(portfolio.handle)
  const description = (portfolio.bio || `${portfolio.fullName} on Otto`).slice(0, 160)

  return {
    title: `${portfolio.fullName} — Creator Portfolio | Otto`,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: 'profile',
      url: canonical,
      title: `${portfolio.fullName} — Creator Portfolio`,
      description,
      images: portfolio.avatarUrl ? [{ url: portfolio.avatarUrl, alt: portfolio.fullName }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${portfolio.fullName} — Creator Portfolio`,
      description,
      images: portfolio.avatarUrl ? [portfolio.avatarUrl] : undefined,
    },
  }
}

export default async function PublicCreatorPortfolioPage({ params }: RouteContext) {
  const { handle } = await params
  const normalizedHandle = normalizeHandleInput(handle)

  if (!normalizedHandle || isReservedHandle(normalizedHandle)) {
    notFound()
  }

  const currentUser = await getCurrentUser()
  const portfolio = await getPublicCreatorPortfolioByHandle(normalizedHandle, currentUser?.id)
  if (!portfolio) {
    notFound()
  }

  return <PortfolioPageClient portfolio={portfolio} isOwner={portfolio.isOwner} />
}
