import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq, inArray } from 'drizzle-orm'
import { applications, brands, creators, db, deals, jobs } from '@/db'
import { getCurrentUser, requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

const MIN_BRIEF_TITLE_LENGTH = 8
const MIN_BRIEF_DESCRIPTION_LENGTH = 80

type CreateJobPayload = {
  title?: string
  description?: string
  jobType?: string
  targetPlatforms?: string[]
  audienceRequirement?: string
  contentFormat?: string
  numberOfPosts?: string | number
  ugcRightsNeeded?: 'yes' | 'no'
  budgetRange?: string
  payType?: string
  deadline?: string
  invitedCreatorId?: string | null
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function GET(request: NextRequest) {
  try {
    const idParam = request.nextUrl.searchParams.get('id')?.trim() || ''
    const scope = request.nextUrl.searchParams.get('scope')?.trim() || ''
    const currentUser = await getCurrentUser(request.headers)

    if (idParam) {
      if (!isUuid(idParam)) {
        return NextResponse.json({ error: 'Job not found.' }, { status: 404 })
      }

      const [row] = await db
        .select({
          id: jobs.id,
          brand_id: jobs.brandId,
          title: jobs.title,
          description: jobs.description,
          category: jobs.category,
          platforms: jobs.platforms,
          deliverables: jobs.deliverables,
          budget_range: jobs.budgetRange,
          budget_min: jobs.budgetMin,
          budget_max: jobs.budgetMax,
          timeline: jobs.timeline,
          deadline: jobs.deadline,
          status: jobs.status,
          created_at: jobs.createdAt,
          brand_company_name: brands.companyName,
          brand_industry: brands.industry,
          brand_website: brands.website,
          brand_logo_url: brands.logoUrl,
          brand_user_id: brands.userId,
        })
        .from(jobs)
        .leftJoin(brands, eq(jobs.brandId, brands.id))
        .where(eq(jobs.id, idParam))
        .limit(1)

      if (!row) {
        return NextResponse.json({ error: 'Job not found.' }, { status: 404 })
      }

      let hasApplied = false
      let isOwner = false

      if (currentUser) {
        isOwner = row.brand_user_id === currentUser.id
        const [creator] = await db
          .select({ id: creators.id })
          .from(creators)
          .where(eq(creators.userId, currentUser.id))
          .limit(1)
        if (creator) {
          const [existingApp] = await db
            .select({ id: applications.id })
            .from(applications)
            .where(and(eq(applications.jobId, idParam), eq(applications.creatorId, creator.id)))
            .limit(1)
          hasApplied = Boolean(existingApp)
        }
      }

      return NextResponse.json({
        job: {
          id: row.id,
          brand_id: row.brand_id,
          title: row.title,
          description: row.description,
          category: row.category,
          platforms: row.platforms || [],
          deliverables: row.deliverables || [],
          budget_range: row.budget_range,
          timeline: row.timeline,
          deadline: row.deadline,
          status: row.status,
          created_at: row.created_at.toISOString(),
          brand: {
            company_name: row.brand_company_name || 'Brand',
            industry: row.brand_industry || 'Tech',
            website: row.brand_website || undefined,
            logo_url: row.brand_logo_url || null,
          },
        },
        hasApplied,
        isOwner,
      })
    }

    if (scope === 'mine') {
      if (!currentUser) {
        return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 })
      }
      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.userId, currentUser.id))
        .limit(1)

      if (!brand) {
        return NextResponse.json({ jobs: [], role: currentUser.role })
      }

      const brandJobs = await db
        .select({
          id: jobs.id,
          brand_id: jobs.brandId,
          title: jobs.title,
          description: jobs.description,
          category: jobs.category,
          platforms: jobs.platforms,
          deliverables: jobs.deliverables,
          budget_range: jobs.budgetRange,
          timeline: jobs.timeline,
          status: jobs.status,
          created_at: jobs.createdAt,
          brand_company_name: brands.companyName,
          brand_industry: brands.industry,
        })
        .from(jobs)
        .leftJoin(brands, eq(jobs.brandId, brands.id))
        .where(eq(jobs.brandId, brand.id))
        .orderBy(desc(jobs.createdAt))
        .limit(100)

      const jobIds = brandJobs.map((j) => j.id)
      const appRows = jobIds.length
        ? await db
            .select({ jobId: applications.jobId, status: applications.status })
            .from(applications)
            .where(inArray(applications.jobId, jobIds))
        : []

      const counts = new Map<string, number>()
      for (const a of appRows) {
        counts.set(a.jobId, (counts.get(a.jobId) || 0) + 1)
      }

      return NextResponse.json({
        role: currentUser.role,
        jobs: brandJobs.map((j) => ({
          id: j.id,
          brand_id: j.brand_id,
          title: j.title,
          description: j.description,
          category: j.category,
          platforms: j.platforms || [],
          deliverables: j.deliverables || [],
          budget_range: j.budget_range,
          timeline: j.timeline,
          status: j.status,
          created_at: j.created_at.toISOString(),
          application_count: counts.get(j.id) || 0,
          brand: {
            company_name: j.brand_company_name || 'Brand',
            industry: j.brand_industry || 'Tech',
          },
        })),
      })
    }

    // Default: open jobs board
    const openJobs = await db
      .select({
        id: jobs.id,
        brand_id: jobs.brandId,
        title: jobs.title,
        description: jobs.description,
        category: jobs.category,
        platforms: jobs.platforms,
        deliverables: jobs.deliverables,
        budget_range: jobs.budgetRange,
        timeline: jobs.timeline,
        status: jobs.status,
        created_at: jobs.createdAt,
        brand_company_name: brands.companyName,
        brand_industry: brands.industry,
        brand_website: brands.website,
      })
      .from(jobs)
      .leftJoin(brands, eq(jobs.brandId, brands.id))
      .where(eq(jobs.status, 'open'))
      .orderBy(desc(jobs.createdAt))
      .limit(100)

    return NextResponse.json({
      role: currentUser?.role || null,
      jobs: openJobs.map((j) => ({
        id: j.id,
        brand_id: j.brand_id,
        title: j.title,
        description: j.description,
        category: j.category,
        platforms: j.platforms || [],
        deliverables: j.deliverables || [],
        budget_range: j.budget_range,
        timeline: j.timeline,
        status: j.status,
        created_at: j.created_at.toISOString(),
        brand: {
          company_name: j.brand_company_name || 'Brand',
          industry: j.brand_industry || 'Tech',
          website: j.brand_website || undefined,
        },
      })),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not fetch jobs.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)
    const payload = (await request.json()) as CreateJobPayload

    const title = payload.title?.trim() || ''
    const description = payload.description?.trim() || ''
    const jobType = payload.jobType?.trim() || ''
    const targetPlatforms = Array.isArray(payload.targetPlatforms)
      ? payload.targetPlatforms.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : []
    const audienceRequirement = payload.audienceRequirement?.trim() || ''
    const contentFormat = payload.contentFormat?.trim() || ''
    const numberOfPosts = Number(payload.numberOfPosts || 0)
    const ugcRightsNeeded = payload.ugcRightsNeeded === 'no' ? 'No' : 'Yes'
    const budgetRange = payload.budgetRange?.trim() || ''
    const payType = payload.payType?.trim() || ''
    const deadline = payload.deadline?.trim() || ''
    const invitedCreatorId = payload.invitedCreatorId?.trim() || ''

    if (!title || !description || !jobType) {
      return NextResponse.json({ error: 'Missing required job basics.' }, { status: 400 })
    }

    if (title.length < MIN_BRIEF_TITLE_LENGTH) {
      return NextResponse.json(
        { error: `Title must be at least ${MIN_BRIEF_TITLE_LENGTH} characters.` },
        { status: 400 }
      )
    }

    if (description.length < MIN_BRIEF_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        { error: `Description must be at least ${MIN_BRIEF_DESCRIPTION_LENGTH} characters so creators can assess fit.` },
        { status: 400 }
      )
    }

    if (!targetPlatforms.length || !audienceRequirement || !contentFormat || numberOfPosts < 1) {
      return NextResponse.json({ error: 'Missing required requirement fields.' }, { status: 400 })
    }

    if (!budgetRange || !payType || !deadline) {
      return NextResponse.json({ error: 'Missing required budget fields.' }, { status: 400 })
    }

    const [brandData] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.userId, currentUser.id))
      .limit(1)

    if (!brandData?.id) {
      return NextResponse.json({ error: 'Brand profile not found. Complete brand onboarding first.' }, { status: 403 })
    }

    const deliverables = [
      `${numberOfPosts} post${numberOfPosts > 1 ? 's' : ''}`,
      `UGC rights: ${ugcRightsNeeded}`,
      `Audience: ${audienceRequirement}`,
      `Format: ${contentFormat}`,
      `Pay type: ${payType}`,
    ]

    const [created] = await db
      .insert(jobs)
      .values({
        brandId: brandData.id,
        title,
        description,
        category: jobType,
        platforms: targetPlatforms,
        deliverables,
        budgetRange,
        timeline: deadline,
        deadline,
        status: 'open',
      })
      .returning({ id: jobs.id })

    if (!created?.id) {
      throw new Error('Failed to create job.')
    }

    let invitedDealId: string | null = null

    if (invitedCreatorId && isUuid(invitedCreatorId)) {
      const [invitedCreator] = await db
        .select({ id: creators.id, userId: creators.userId })
        .from(creators)
        .where(eq(creators.id, invitedCreatorId))
        .limit(1)

      if (invitedCreator?.id) {
        const [deal] = await db
          .insert(deals)
          .values({
            jobId: created.id,
            brandId: brandData.id,
            creatorId: invitedCreator.id,
            status: 'application_sent',
          })
          .returning({ id: deals.id })

        invitedDealId = deal?.id || null

        if (invitedCreator.userId) {
          await createNotification({
            userId: invitedCreator.userId,
            type: 'deal_update',
            content: `A brand invited you to apply to "${title}".`,
            linkUrl: invitedDealId ? `/deals/${invitedDealId}` : `/jobs/${created.id}`,
          })
        }
      }
    }

    return NextResponse.json({ ok: true, id: created.id, invitedDealId }, { status: 201 })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not create job.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)
    const body = await request.json()
    const jobId = String(body?.id || '').trim()
    const status = String(body?.status || '').trim()

    if (!jobId || !isUuid(jobId)) {
      return NextResponse.json({ error: 'Valid job id is required.' }, { status: 400 })
    }

    if (!['open', 'filled', 'closed'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status.' }, { status: 400 })
    }

    const [brand] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.userId, currentUser.id))
      .limit(1)

    if (!brand) {
      return NextResponse.json({ error: 'Brand profile not found.' }, { status: 403 })
    }

    const [updated] = await db
      .update(jobs)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(jobs.id, jobId), eq(jobs.brandId, brand.id)))
      .returning({ id: jobs.id, status: jobs.status })

    if (!updated) {
      return NextResponse.json({ error: 'Job not found or forbidden.' }, { status: 404 })
    }

    return NextResponse.json({ ok: true, job: updated })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update job.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
