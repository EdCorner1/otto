import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Briefcase, ExternalLink, Globe } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState } from '@/components/ui'
import { getPublicBrandBySlug } from '@/lib/public-brand-portfolio'

type RouteContext = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: RouteContext): Promise<Metadata> {
  const { slug } = await params
  const brand = await getPublicBrandBySlug(slug)

  if (!brand) {
    return {
      title: 'Brand not found | Otto',
      robots: { index: false, follow: false },
    }
  }

  return {
    title: `${brand.company_name} — Brand Profile | Otto`,
    description: (brand.bio || `Explore open UGC briefs from ${brand.company_name} on Otto.`).slice(
      0,
      160
    ),
  }
}

export default async function PublicBrandPage({ params }: RouteContext) {
  const { slug } = await params
  const brand = await getPublicBrandBySlug(slug)

  if (!brand) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <EmptyState
            icon={<Briefcase className="h-6 w-6 text-ink" />}
            title="Brand not found"
            description="This brand page doesn't exist or isn't public yet."
            action={
              <Link href="/">
                <Button variant="primary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to Otto
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="font-display text-xl font-bold tracking-tight text-ink">Otto</span>
            <span className="h-2 w-2 rounded-full bg-accent" />
          </Link>

          <div className="flex items-center gap-2.5">
            {brand.website ? (
              <a href={brand.website} target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="sm" leftIcon={<Globe className="h-4 w-4" />}>
                  Website
                </Button>
              </a>
            ) : null}
            <Link href="/brands">
              <Button variant="outline" size="sm">
                All brands
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <Card padding="lg">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar src={brand.logo_url} name={brand.company_name} size="xl" className="h-20 w-20" />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                    {brand.company_name}
                  </h1>
                  {brand.industry ? (
                    <div className="mt-2">
                      <Badge variant="accent" size="sm">
                        {brand.industry}
                      </Badge>
                    </div>
                  ) : null}
                </div>

                {brand.website ? (
                  <a href={brand.website} target="_blank" rel="noopener noreferrer">
                    <Button
                      variant="outline"
                      size="sm"
                      rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
                    >
                      Visit site
                    </Button>
                  </a>
                ) : null}
              </div>

              {brand.bio ? (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{brand.bio}</p>
              ) : null}
            </div>
          </div>
        </Card>

        <section className="mt-10">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="section-label">Open briefs</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
                Active campaigns
              </h2>
            </div>
            <Badge variant={brand.activeJobs.length > 0 ? 'accent' : 'outline'} size="sm">
              {brand.activeJobs.length} open
            </Badge>
          </div>

          {brand.activeJobs.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="h-6 w-6 text-ink" />}
              title="No active campaigns right now"
              description="Check back soon or browse creators and other open briefs on Otto."
              action={
                <Link href="/explore">
                  <Button variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Explore creators
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {brand.activeJobs.map((job) => (
                <Card key={job.id} hoverable padding="md">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-lg font-semibold text-ink">{job.title}</h3>
                      {job.description ? (
                        <p className="mt-1.5 line-clamp-2 text-sm text-muted">{job.description}</p>
                      ) : null}

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {job.platforms.map((platform) => (
                          <Badge key={platform} variant="default" size="sm">
                            {platform}
                          </Badge>
                        ))}
                        {job.budget_min > 0 && job.budget_max > 0 ? (
                          <Badge variant="accent" size="sm">
                            ${job.budget_min.toLocaleString()} – ${job.budget_max.toLocaleString()}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <Link href={`/jobs/${job.id}/apply`} className="shrink-0">
                      <Button
                        variant="secondary"
                        size="md"
                        rightIcon={<ArrowRight className="h-4 w-4" />}
                      >
                        Apply
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
