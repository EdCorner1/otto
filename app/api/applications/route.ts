import { NextRequest, NextResponse } from 'next/server'
import { and, desc, eq, ne } from 'drizzle-orm'
import { applications, brands, creators, db, deals, jobs } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

type ApplicationPayload = {
  jobId?: string
  portfolioLinks?: string[]
  pitchMessage?: string
  proposedRate?: number | null
  availabilityDate?: string | null
}

function normalizeLinks(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 8)
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)
    const jobId = request.nextUrl.searchParams.get('job_id')?.trim() || ''

    if (jobId) {
      if (!isUuid(jobId)) {
        return NextResponse.json({ error: 'Invalid job id.' }, { status: 400 })
      }

      const [brand] = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.userId, currentUser.id))
        .limit(1)

      if (!brand) {
        return NextResponse.json({ error: 'Only brands can manage job applications.' }, { status: 403 })
      }

      const [job] = await db
        .select({
          id: jobs.id,
          title: jobs.title,
          status: jobs.status,
          budget_range: jobs.budgetRange,
          timeline: jobs.timeline,
          brandId: jobs.brandId,
        })
        .from(jobs)
        .where(and(eq(jobs.id, jobId), eq(jobs.brandId, brand.id)))
        .limit(1)

      if (!job) {
        return NextResponse.json({ error: 'Job not found or forbidden.' }, { status: 404 })
      }

      const rows = await db
        .select({
          id: applications.id,
          job_id: applications.jobId,
          creator_id: applications.creatorId,
          message: applications.message,
          proposed_rate: applications.proposedRate,
          status: applications.status,
          created_at: applications.createdAt,
          creator_name: creators.displayName,
          creator_handle: creators.handle,
          creator_avatar: creators.avatarUrl,
          creator_headline: creators.headline,
        })
        .from(applications)
        .leftJoin(creators, eq(applications.creatorId, creators.id))
        .where(eq(applications.jobId, jobId))
        .orderBy(desc(applications.createdAt))

      return NextResponse.json({
        job,
        applications: rows.map((row) => ({
          id: row.id,
          job_id: row.job_id,
          creator_id: row.creator_id,
          message: row.message,
          proposed_rate: row.proposed_rate,
          status: row.status,
          created_at: row.created_at.toISOString(),
          creator: {
            id: row.creator_id,
            display_name: row.creator_name || 'Creator',
            handle: row.creator_handle || null,
            avatar_url: row.creator_avatar || null,
            headline: row.creator_headline || null,
          },
        })),
      })
    }

    // Creator's own applications
    const [creator] = await db
      .select({ id: creators.id })
      .from(creators)
      .where(eq(creators.userId, currentUser.id))
      .limit(1)

    if (!creator) {
      return NextResponse.json({ applications: [] })
    }

    const rows = await db
      .select({
        id: applications.id,
        job_id: applications.jobId,
        status: applications.status,
        proposed_rate: applications.proposedRate,
        created_at: applications.createdAt,
        job_title: jobs.title,
        brand_name: brands.companyName,
      })
      .from(applications)
      .leftJoin(jobs, eq(applications.jobId, jobs.id))
      .leftJoin(brands, eq(jobs.brandId, brands.id))
      .where(eq(applications.creatorId, creator.id))
      .orderBy(desc(applications.createdAt))

    return NextResponse.json({
      applications: rows.map((row) => ({
        ...row,
        created_at: row.created_at.toISOString(),
      })),
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch applications.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)
    const body = (await request.json()) as ApplicationPayload

    const jobId = body.jobId?.trim()
    const pitchMessage = body.pitchMessage?.trim()
    const portfolioLinks = normalizeLinks(body.portfolioLinks)
    const proposedRate =
      typeof body.proposedRate === 'number' && Number.isFinite(body.proposedRate)
        ? Math.round(body.proposedRate)
        : null
    const availabilityDate =
      typeof body.availabilityDate === 'string' && body.availabilityDate.trim()
        ? body.availabilityDate.trim()
        : null

    if (!jobId || !isUuid(jobId)) {
      return NextResponse.json({ error: 'Valid job id is required.' }, { status: 400 })
    }

    if (!pitchMessage) {
      return NextResponse.json({ error: 'Pitch message is required.' }, { status: 400 })
    }

    if (portfolioLinks.length === 0) {
      return NextResponse.json({ error: 'Add at least one portfolio link.' }, { status: 400 })
    }

    const [creatorData] = await db
      .select({ id: creators.id, displayName: creators.displayName })
      .from(creators)
      .where(eq(creators.userId, currentUser.id))
      .limit(1)

    if (!creatorData?.id) {
      return NextResponse.json({ error: 'Complete creator onboarding before applying.' }, { status: 403 })
    }

    const [existing] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.jobId, jobId), eq(applications.creatorId, creatorData.id)))
      .limit(1)

    if (existing?.id) {
      return NextResponse.json({ error: 'You already applied to this brief.' }, { status: 409 })
    }

    const [jobData] = await db
      .select({ id: jobs.id, status: jobs.status, title: jobs.title, brandId: jobs.brandId })
      .from(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.status, 'open')))
      .limit(1)

    if (!jobData?.id) {
      return NextResponse.json({ error: 'This brief is no longer open.' }, { status: 400 })
    }

    const enrichedMessage = [
      pitchMessage,
      '',
      'Portfolio links:',
      ...portfolioLinks.map((link) => `- ${link}`),
      availabilityDate ? `Availability date: ${availabilityDate}` : 'Availability date: Flexible',
    ].join('\n')

    const [inserted] = await db
      .insert(applications)
      .values({
        jobId,
        creatorId: creatorData.id,
        message: enrichedMessage,
        proposedRate,
        status: 'pending',
      })
      .returning({ id: applications.id })

    const [brandRow] = await db
      .select({ userId: brands.userId })
      .from(brands)
      .where(eq(brands.id, jobData.brandId))
      .limit(1)

    if (brandRow?.userId) {
      await createNotification({
        userId: brandRow.userId,
        type: 'new_application',
        content: `${creatorData.displayName || 'A creator'} applied to "${jobData.title}".`,
        linkUrl: `/jobs/${jobId}/manage`,
      })
    }

    return NextResponse.json({ ok: true, id: inserted.id }, { status: 201 })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not submit application.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)
    const body = await request.json()
    const applicationId = String(body?.applicationId || '').trim()
    const action = String(body?.action || '').trim()

    if (!applicationId || !isUuid(applicationId)) {
      return NextResponse.json({ error: 'Valid application id is required.' }, { status: 400 })
    }

    if (!['accept', 'reject'].includes(action)) {
      return NextResponse.json({ error: 'Action must be accept or reject.' }, { status: 400 })
    }

    const [brand] = await db
      .select({ id: brands.id, companyName: brands.companyName })
      .from(brands)
      .where(eq(brands.userId, currentUser.id))
      .limit(1)

    if (!brand) {
      return NextResponse.json({ error: 'Only brands can review applications.' }, { status: 403 })
    }

    const [app] = await db
      .select({
        id: applications.id,
        jobId: applications.jobId,
        creatorId: applications.creatorId,
        proposedRate: applications.proposedRate,
        jobBrandId: jobs.brandId,
        jobTitle: jobs.title,
      })
      .from(applications)
      .innerJoin(jobs, eq(applications.jobId, jobs.id))
      .where(eq(applications.id, applicationId))
      .limit(1)

    if (!app || app.jobBrandId !== brand.id) {
      return NextResponse.json({ error: 'Application not found or forbidden.' }, { status: 404 })
    }

    if (action === 'reject') {
      await db
        .update(applications)
        .set({ status: 'rejected', updatedAt: new Date() })
        .where(eq(applications.id, applicationId))

      return NextResponse.json({ ok: true, status: 'rejected' })
    }

    // Accept application -> create deal & notify creator
    await db
      .update(applications)
      .set({ status: 'accepted', updatedAt: new Date() })
      .where(eq(applications.id, applicationId))

    await db
      .update(applications)
      .set({ status: 'rejected', updatedAt: new Date() })
      .where(and(eq(applications.jobId, app.jobId), ne(applications.id, applicationId)))

    const [newDeal] = await db
      .insert(deals)
      .values({
        jobId: app.jobId,
        brandId: brand.id,
        creatorId: app.creatorId,
        status: 'offered',
        budget: app.proposedRate,
      })
      .returning({ id: deals.id })

    await db
      .update(jobs)
      .set({ status: 'filled', updatedAt: new Date() })
      .where(eq(jobs.id, app.jobId))

    const [creatorRow] = await db
      .select({ userId: creators.userId })
      .from(creators)
      .where(eq(creators.id, app.creatorId))
      .limit(1)

    if (creatorRow?.userId) {
      await createNotification({
        userId: creatorRow.userId,
        type: 'application_accepted',
        content: `${brand.companyName} accepted your application for "${app.jobTitle}".`,
        linkUrl: newDeal?.id ? `/deals/${newDeal.id}` : '/deals',
      })
    }

    return NextResponse.json({ ok: true, status: 'accepted', dealId: newDeal?.id || null })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update application.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
