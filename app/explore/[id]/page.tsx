import Link from 'next/link'
import { ArrowRight, Search } from 'lucide-react'
import PortfolioPageClient from '@/app/(app)/[handle]/PortfolioPageClient'
import { Button, EmptyState } from '@/components/ui'
import { getPublicCreatorPortfolioById } from '@/lib/public-creator-portfolio'
import { getCurrentUser } from '@/lib/session'

type RouteContext = { params: Promise<{ id: string }> }

export default async function ExploreCreatorDetailPage({ params }: RouteContext) {
  const { id } = await params
  const currentUser = await getCurrentUser()
  const portfolio = await getPublicCreatorPortfolioById(id, currentUser?.id)

  if (!portfolio) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <EmptyState
            icon={<Search className="h-6 w-6 text-ink" />}
            title="Creator not found"
            description="This profile link is no longer live, or the creator hasn't published their page yet."
            action={
              <Link href="/explore">
                <Button variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Browse creators
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  return <PortfolioPageClient portfolio={portfolio} isOwner={portfolio.isOwner} />
}
