import { and, asc, desc, eq } from 'drizzle-orm'
import { brands, db, hasDatabaseUrl, jobs } from '@/db'

export type PublicBrand = {
  id: string
  company_name: string
  logo_url: string | null
  bio: string | null
  industry: string | null
  website: string | null
  brand_slug: string | null
  is_public: boolean
  activeJobs: Array<{
    id: string
    title: string
    description: string | null
    platforms: string[]
    budget_min: number
    budget_max: number
    status: string
    created_at: string
  }>
}

export type PublicBrandDirectoryItem = {
  id: string
  companyName: string
  logoUrl: string | null
  industry: string | null
  bio: string | null
  brandSlug: string | null
  activeJobCount: number
}

export async function getPublicBrandBySlug(slug: string): Promise<PublicBrand | null> {
  if (!hasDatabaseUrl() || !slug.trim()) return null

  const [brand] = await db
    .select({
      id: brands.id,
      companyName: brands.companyName,
      logoUrl: brands.logoUrl,
      bio: brands.bio,
      industry: brands.industry,
      website: brands.website,
      brandSlug: brands.brandSlug,
      isPublic: brands.isPublic,
    })
    .from(brands)
    .where(and(eq(brands.brandSlug, slug.trim()), eq(brands.isPublic, true)))
    .limit(1)

  if (!brand) return null

  const activeJobs = await db
    .select({
      id: jobs.id,
      title: jobs.title,
      description: jobs.description,
      platforms: jobs.platforms,
      budgetMin: jobs.budgetMin,
      budgetMax: jobs.budgetMax,
      status: jobs.status,
      createdAt: jobs.createdAt,
    })
    .from(jobs)
    .where(and(eq(jobs.brandId, brand.id), eq(jobs.status, 'open')))
    .orderBy(desc(jobs.createdAt))

  return {
    id: brand.id,
    company_name: brand.companyName,
    logo_url: brand.logoUrl,
    bio: brand.bio,
    industry: brand.industry,
    website: brand.website,
    brand_slug: brand.brandSlug,
    is_public: brand.isPublic,
    activeJobs: activeJobs.map((job) => ({
      id: job.id,
      title: job.title,
      description: job.description,
      platforms: Array.isArray(job.platforms) ? job.platforms : [],
      budget_min: job.budgetMin ?? 0,
      budget_max: job.budgetMax ?? 0,
      status: job.status,
      created_at: job.createdAt instanceof Date ? job.createdAt.toISOString() : String(job.createdAt),
    })),
  }
}

export async function getPublicBrandsDirectory(): Promise<PublicBrandDirectoryItem[]> {
  if (!hasDatabaseUrl()) return []

  const [brandRows, openJobs] = await Promise.all([
    db
      .select({
        id: brands.id,
        companyName: brands.companyName,
        logoUrl: brands.logoUrl,
        industry: brands.industry,
        bio: brands.bio,
        brandSlug: brands.brandSlug,
      })
      .from(brands)
      .orderBy(asc(brands.companyName)),
    db
      .select({ brandId: jobs.brandId })
      .from(jobs)
      .where(eq(jobs.status, 'open')),
  ])

  const jobCounts: Record<string, number> = {}
  for (const row of openJobs) {
    jobCounts[row.brandId] = (jobCounts[row.brandId] || 0) + 1
  }

  return brandRows.map((brand) => ({
    id: brand.id,
    companyName: brand.companyName,
    logoUrl: brand.logoUrl,
    industry: brand.industry,
    bio: brand.bio,
    brandSlug: brand.brandSlug,
    activeJobCount: jobCounts[brand.id] || 0,
  }))
}
