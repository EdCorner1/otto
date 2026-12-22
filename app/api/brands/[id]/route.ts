import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq } from 'drizzle-orm'
import { brands, db, jobs, user as userTable } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'

export const runtime = 'nodejs'

type RouteContext = {
  params: Promise<{ id: string }>
}

type BrandUpdatePayload = {
  company_name?: string
  bio?: string
  logo_url?: string
  industry?: string
  website?: string
}

function normalizeOptional(value: unknown) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params

    let brandRow:
      | {
          id: string
          userId: string
          companyName: string
          logoUrl: string | null
          bio: string | null
          industry: string | null
          website: string | null
          createdAt: Date
        }
      | undefined

    if (id === 'me') {
      const sessionUser = await requireUser(request.headers)
      const [found] = await db
        .select({
          id: brands.id,
          userId: brands.userId,
          companyName: brands.companyName,
          logoUrl: brands.logoUrl,
          bio: brands.bio,
          industry: brands.industry,
          website: brands.website,
          createdAt: brands.createdAt,
        })
        .from(brands)
        .where(eq(brands.userId, sessionUser.id))
        .limit(1)
      brandRow = found
    } else {
      const [found] = await db
        .select({
          id: brands.id,
          userId: brands.userId,
          companyName: brands.companyName,
          logoUrl: brands.logoUrl,
          bio: brands.bio,
          industry: brands.industry,
          website: brands.website,
          createdAt: brands.createdAt,
        })
        .from(brands)
        .where(eq(brands.id, id))
        .limit(1)
      brandRow = found
    }

    if (!brandRow) {
      return NextResponse.json({ error: 'Brand not found.' }, { status: 404 })
    }

    const activeBriefs = await db
      .select({
        id: jobs.id,
        title: jobs.title,
        budget_range: jobs.budgetRange,
        deadline: jobs.deadline,
        platforms: jobs.platforms,
        status: jobs.status,
      })
      .from(jobs)
      .where(and(eq(jobs.brandId, brandRow.id), eq(jobs.status, 'open')))
      .orderBy(desc(jobs.createdAt))

    return NextResponse.json({
      id: brandRow.id,
      user_id: brandRow.userId,
      company_name: brandRow.companyName,
      logo_url: brandRow.logoUrl,
      bio: brandRow.bio,
      industry: brandRow.industry,
      website: brandRow.website,
      created_at: brandRow.createdAt.toISOString(),
      active_briefs: activeBriefs,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not load brand profile.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireUser(request.headers)
    const { id } = await context.params

    const [existingBrand] = await db
      .select({ id: brands.id, userId: brands.userId, companyName: brands.companyName })
      .from(brands)
      .where(id === 'me' ? eq(brands.userId, sessionUser.id) : eq(brands.id, id))
      .limit(1)

    if (!existingBrand) {
      return NextResponse.json({ error: 'Brand not found.' }, { status: 404 })
    }

    if (existingBrand.userId !== sessionUser.id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 })
    }

    const body = (await request.json()) as BrandUpdatePayload
    const companyName = normalizeOptional(body.company_name) || existingBrand.companyName

    const [updatedBrand] = await db
      .update(brands)
      .set({
        companyName,
        bio: normalizeOptional(body.bio),
        logoUrl: normalizeOptional(body.logo_url),
        industry: normalizeOptional(body.industry),
        website: normalizeOptional(body.website),
        updatedAt: new Date(),
      })
      .where(eq(brands.id, existingBrand.id))
      .returning({
        id: brands.id,
        company_name: brands.companyName,
        logo_url: brands.logoUrl,
        bio: brands.bio,
        industry: brands.industry,
        website: brands.website,
        created_at: brands.createdAt,
        updated_at: brands.updatedAt,
      })

    if (!updatedBrand) {
      return NextResponse.json({ error: 'Could not update brand.' }, { status: 500 })
    }

    await db
      .update(userTable)
      .set({ role: 'brand', updatedAt: new Date() })
      .where(eq(userTable.id, sessionUser.id))

    return NextResponse.json({ ok: true, brand: updatedBrand })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update brand profile.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
