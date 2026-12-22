import Link from 'next/link'
import { ArrowRight, Briefcase, Search } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, Input } from '@/components/ui'
import { getPublicBrandsDirectory } from '@/lib/public-brand-portfolio'

type BrandsPageProps = {
  searchParams: Promise<{ q?: string; industry?: string }>
}

export default async function BrandDiscoveryPage({ searchParams }: BrandsPageProps) {
  const params = await searchParams
  const search = (params.q || '').trim()
  const industry = (params.industry || 'All').trim() || 'All'

  const brands = await getPublicBrandsDirectory()

  const industriesSet = new Set<string>()
  for (const brand of brands) {
    if (brand.industry?.trim()) industriesSet.add(brand.industry.trim())
  }
  const industries = ['All', ...Array.from(industriesSet).sort((a, b) => a.localeCompare(b))]

  const queryLower = search.toLowerCase()
  const filtered = brands.filter((brand) => {
    const matchesSearch =
      !queryLower ||
      brand.companyName.toLowerCase().includes(queryLower) ||
      (brand.industry || '').toLowerCase().includes(queryLower) ||
      (brand.bio || '').toLowerCase().includes(queryLower)
    const matchesIndustry = industry === 'All' || brand.industry === industry
    return matchesSearch && matchesIndustry
  })

  const buildFilterHref = (nextIndustry: string) => {
    const qs = new URLSearchParams()
    if (search) qs.set('q', search)
    if (nextIndustry !== 'All') qs.set('industry', nextIndustry)
    const str = qs.toString()
    return str ? `/brands?${str}` : '/brands'
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-8">
        <p className="section-label">Brand directory</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Discover brands
        </h1>
        <p className="mt-2 text-sm text-muted">
          Browse active brands hiring UGC creators and jump directly into their open briefs.
        </p>
      </div>

      <Card padding="md" className="mb-6 space-y-4">
        <form action="/brands" method="GET" className="flex flex-col gap-3 sm:flex-row">
          {industry !== 'All' ? <input type="hidden" name="industry" value={industry} /> : null}
          <div className="flex-1">
            <Input
              name="q"
              defaultValue={search}
              placeholder="Search by brand name or industry..."
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <Button type="submit" variant="secondary">
            Search
          </Button>
          {search || industry !== 'All' ? (
            <Link href="/brands">
              <Button variant="outline">Clear</Button>
            </Link>
          ) : null}
        </form>

        {industries.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            {industries.map((option) => {
              const active = option === industry
              return (
                <Link
                  key={option}
                  href={buildFilterHref(option)}
                  className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-border bg-canvas text-muted hover:border-ink/25 hover:text-ink'
                  }`}
                >
                  {option}
                </Link>
              )
            })}
          </div>
        ) : null}
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6 text-ink" />}
          title="No brands match your filters"
          description="Try clearing your search or selecting another industry."
          action={
            <Link href="/brands">
              <Button variant="primary">Clear filters</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((brand) => {
            const displayName = brand.companyName || 'Unnamed brand'
            return (
              <Card key={brand.id} hoverable padding="md" className="flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar src={brand.logoUrl} name={displayName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-base font-semibold text-ink">
                      {displayName}
                    </h2>
                    <p className="truncate text-xs text-muted">
                      {brand.industry || 'Consumer & Tech'}
                    </p>
                    {brand.bio ? (
                      <p className="mt-1.5 line-clamp-2 text-xs text-muted">{brand.bio}</p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
                  <Badge variant={brand.activeJobCount > 0 ? 'accent' : 'outline'} size="sm">
                    {brand.activeJobCount} active brief{brand.activeJobCount === 1 ? '' : 's'}
                  </Badge>

                  <Link href={`/brands/${brand.id}`}>
                    <Button
                      variant="ghost"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      View briefs
                    </Button>
                  </Link>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
