import { NextRequest, NextResponse } from 'next/server'
import { and, asc, eq, ne } from 'drizzle-orm'
import { applications, brands, creators, db, deals, jobs, messages } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'
import { createNotification } from '@/lib/server/notifications'

export const runtime = 'nodejs'

type Role = 'brand' | 'creator'
type RouteContext = { params: Promise<{ id: string }> }

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function statusRank(status: string): number {
  const order = [
    'application_sent',
    'under_review',
    'offered',
    'accepted',
    'in_progress',
    'submitted',
    'reviewed',
    'paid',
    'complete',
  ]
  return order.indexOf(status)
}

function canAccessDeal(
  deal: { brandId: string | null; creatorId: string | null },
  role: Role,
  brandId: string | null,
  creatorId: string | null
) {
  if (role === 'brand') return Boolean(brandId && deal.brandId === brandId)
  return Boolean(creatorId && deal.creatorId === creatorId)
}

async function resolveContext(request: NextRequest) {
  const currentUser = await requireUser(request.headers)
  const [[brandRow], [creatorRow]] = await Promise.all([
    db.select({ id: brands.id, companyName: brands.companyName }).from(brands).where(eq(brands.userId, currentUser.id)).limit(1),
    db.select({ id: creators.id, displayName: creators.displayName }).from(creators).where(eq(creators.userId, currentUser.id)).limit(1),
  ])

  const role: Role = currentUser.role === 'brand' || (brandRow && !creatorRow) ? 'brand' : 'creator'

  return {
    user: currentUser,
    role,
    brandId: brandRow?.id || null,
    creatorId: creatorRow?.id || null,
    senderName:
      role === 'brand'
        ? brandRow?.companyName || currentUser.name || 'Brand'
        : creatorRow?.displayName || currentUser.name || 'Creator',
  }
}

async function insertSystemMessage(dealId: string, senderId: string, type: string, text: string) {
  await db.insert(messages).values({
    dealId,
    senderId,
    content: `[SYSTEM:${type}] ${text}`,
  })
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    const auth = await resolveContext(request)

    const [row] = await db
      .select({
        id: deals.id,
        jobId: deals.jobId,
        brandId: deals.brandId,
        creatorId: deals.creatorId,
        status: deals.status,
        budget: deals.budget,
        amount: deals.amount,
        submittedUrl: deals.submittedUrl,
        submittedNotes: deals.submittedNotes,
        createdAt: deals.createdAt,
        updatedAt: deals.updatedAt,
        jobTitle: jobs.title,
        jobDescription: jobs.description,
        brandCompanyName: brands.companyName,
        brandLogoUrl: brands.logoUrl,
        creatorDisplayName: creators.displayName,
        creatorAvatarUrl: creators.avatarUrl,
        creatorHandle: creators.handle,
      })
      .from(deals)
      .leftJoin(jobs, eq(deals.jobId, jobs.id))
      .leftJoin(brands, eq(deals.brandId, brands.id))
      .leftJoin(creators, eq(deals.creatorId, creators.id))
      .where(eq(deals.id, id))
      .limit(1)

    if (!row) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(row, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let jobApplications: unknown[] = []
    if (auth.role === 'brand' && row.jobId) {
      const apps = await db
        .select({
          id: applications.id,
          status: applications.status,
          message: applications.message,
          proposed_rate: applications.proposedRate,
          created_at: applications.createdAt,
          creator_id: applications.creatorId,
          creator_name: creators.displayName,
          creator_avatar: creators.avatarUrl,
          creator_headline: creators.headline,
        })
        .from(applications)
        .leftJoin(creators, eq(applications.creatorId, creators.id))
        .where(eq(applications.jobId, row.jobId))
        .orderBy(asc(applications.createdAt))

      jobApplications = apps.map((a) => ({
        id: a.id,
        status: a.status,
        message: a.message,
        proposed_rate: a.proposed_rate,
        created_at: a.created_at.toISOString(),
        creator_id: a.creator_id,
        creators: {
          id: a.creator_id,
          display_name: a.creator_name || 'Creator',
          avatar_url: a.creator_avatar || null,
          headline: a.creator_headline || null,
        },
      }))
    }

    return NextResponse.json({
      role: auth.role,
      currentUserId: auth.user.id,
      creatorId: auth.creatorId,
      brandId: auth.brandId,
      deal: {
        id: row.id,
        job_id: row.jobId,
        brand_id: row.brandId,
        creator_id: row.creatorId,
        status: row.status,
        budget: row.budget,
        amount: row.amount,
        value: row.budget ?? row.amount ?? null,
        submitted_url: row.submittedUrl,
        submitted_notes: row.submittedNotes,
        created_at: row.createdAt.toISOString(),
        updated_at: row.updatedAt.toISOString(),
        jobs: row.jobId
          ? { id: row.jobId, title: row.jobTitle || 'Untitled deal', description: row.jobDescription || '' }
          : null,
        brands: row.brandId
          ? { id: row.brandId, company_name: row.brandCompanyName || 'Brand', logo_url: row.brandLogoUrl }
          : null,
        creators: row.creatorId
          ? {
              id: row.creatorId,
              display_name: row.creatorDisplayName || 'Creator',
              avatar_url: row.creatorAvatarUrl,
              handle: row.creatorHandle,
            }
          : null,
      },
      applications: jobApplications,
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch deal.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    const auth = await resolveContext(request)

    const [deal] = await db
      .select({
        id: deals.id,
        jobId: deals.jobId,
        brandId: deals.brandId,
        creatorId: deals.creatorId,
        status: deals.status,
        budget: deals.budget,
        amount: deals.amount,
      })
      .from(deals)
      .where(eq(deals.id, id))
      .limit(1)

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found.' }, { status: 404 })
    }

    if (!canAccessDeal(deal, auth.role, auth.brandId, auth.creatorId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const action = String(body?.action || '')

    if (action === 'brand_accept_application') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can accept applications.' }, { status: 403 })
      }
      const applicationId = String(body?.applicationId || '').trim()
      if (!applicationId || !isUuid(applicationId) || !deal.jobId) {
        return NextResponse.json({ error: 'Missing application id.' }, { status: 400 })
      }

      const [app] = await db
        .select({
          id: applications.id,
          creatorId: applications.creatorId,
          proposedRate: applications.proposedRate,
          creatorName: creators.displayName,
          creatorUserId: creators.userId,
        })
        .from(applications)
        .leftJoin(creators, eq(applications.creatorId, creators.id))
        .where(and(eq(applications.id, applicationId), eq(applications.jobId, deal.jobId)))
        .limit(1)

      if (!app) {
        return NextResponse.json({ error: 'Application not found.' }, { status: 404 })
      }

      await db
        .update(deals)
        .set({
          creatorId: app.creatorId,
          status: 'offered',
          ...(app.proposedRate != null ? { budget: app.proposedRate } : {}),
          updatedAt: new Date(),
        })
        .where(eq(deals.id, id))

      await Promise.all([
        db.update(applications).set({ status: 'rejected', updatedAt: new Date() }).where(and(eq(applications.jobId, deal.jobId), ne(applications.id, applicationId))),
        db.update(applications).set({ status: 'accepted', updatedAt: new Date() }).where(eq(applications.id, applicationId)),
      ])

      await insertSystemMessage(id, auth.user.id, 'offer', `Offer extended to ${app.creatorName || 'creator'}.`)

      const [jobRow] = await db.select({ title: jobs.title }).from(jobs).where(eq(jobs.id, deal.jobId)).limit(1)

      if (app.creatorUserId) {
        await createNotification({
          userId: app.creatorUserId,
          type: 'application_accepted',
          content: `${auth.senderName} accepted your application${jobRow?.title ? ` for "${jobRow.title}"` : ''}.`,
          linkUrl: `/deals/${id}`,
        })
      }

      return NextResponse.json({ ok: true, status: 'offered' })
    }

    if (action === 'creator_offer_response') {
      if (auth.role !== 'creator') {
        return NextResponse.json({ error: 'Only creators can respond to offers.' }, { status: 403 })
      }
      const response = String(body?.response || '')
      if (!['accept', 'decline'].includes(response)) {
        return NextResponse.json({ error: 'Invalid response.' }, { status: 400 })
      }

      const nextStatus = response === 'accept' ? 'accepted' : 'archived'
      await db.update(deals).set({ status: nextStatus, updatedAt: new Date() }).where(eq(deals.id, id))

      await insertSystemMessage(
        id,
        auth.user.id,
        'offer_response',
        response === 'accept' ? 'Offer accepted.' : 'Offer declined.'
      )

      if (deal.brandId) {
        const [brandRow] = await db.select({ userId: brands.userId }).from(brands).where(eq(brands.id, deal.brandId)).limit(1)
        if (brandRow?.userId) {
          await createNotification({
            userId: brandRow.userId,
            type: 'deal_update',
            content: response === 'accept' ? `${auth.senderName} accepted your offer.` : `${auth.senderName} declined your offer.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }

      return NextResponse.json({ ok: true, status: nextStatus })
    }

    if (action === 'add_brief') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can add briefs.' }, { status: 403 })
      }
      const text = String(body?.text || '').trim()
      const assetUrl = String(body?.assetUrl || '').trim()
      if (!text && !assetUrl) {
        return NextResponse.json({ error: 'Add brief text or an asset URL.' }, { status: 400 })
      }

      const payload = [text, assetUrl ? `Asset: ${assetUrl}` : ''].filter(Boolean).join('\n')
      await insertSystemMessage(id, auth.user.id, 'brief', payload)

      if (statusRank(deal.status) < statusRank('in_progress')) {
        await db.update(deals).set({ status: 'in_progress', updatedAt: new Date() }).where(eq(deals.id, id))
      }

      if (deal.creatorId) {
        const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
        if (creatorRow?.userId) {
          await createNotification({
            userId: creatorRow.userId,
            type: 'deal_update',
            content: `${auth.senderName} posted a new brief update.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }

      return NextResponse.json({ ok: true })
    }

    if (action === 'add_creator_asset') {
      if (auth.role !== 'creator') {
        return NextResponse.json({ error: 'Only creators can add work assets.' }, { status: 403 })
      }
      const text = String(body?.text || '').trim()
      const assetUrl = String(body?.assetUrl || '').trim()
      if (!text && !assetUrl) {
        return NextResponse.json({ error: 'Add details or an asset URL.' }, { status: 400 })
      }

      const payload = [text, assetUrl ? `Asset: ${assetUrl}` : ''].filter(Boolean).join('\n')
      await insertSystemMessage(id, auth.user.id, 'asset', payload)

      if (statusRank(deal.status) < statusRank('in_progress')) {
        await db.update(deals).set({ status: 'in_progress', updatedAt: new Date() }).where(eq(deals.id, id))
      }

      if (deal.brandId) {
        const [brandRow] = await db.select({ userId: brands.userId }).from(brands).where(eq(brands.id, deal.brandId)).limit(1)
        if (brandRow?.userId) {
          await createNotification({
            userId: brandRow.userId,
            type: 'deal_update',
            content: `${auth.senderName} shared new work for your review.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }

      return NextResponse.json({ ok: true })
    }

    if (action === 'mark_submitted') {
      if (auth.role !== 'creator') {
        return NextResponse.json({ error: 'Only creators can submit work.' }, { status: 403 })
      }
      const submissionUrl = String(body?.submissionUrl || '').trim() || null
      const submissionNotes = String(body?.submissionNotes || '').trim() || null

      await db
        .update(deals)
        .set({
          status: 'submitted',
          submittedUrl: submissionUrl,
          submittedNotes: submissionNotes,
          updatedAt: new Date(),
        })
        .where(eq(deals.id, id))

      await insertSystemMessage(
        id,
        auth.user.id,
        'submission',
        [submissionUrl ? `Submitted: ${submissionUrl}` : '', submissionNotes || 'Work submitted.'].filter(Boolean).join('\n')
      )

      if (deal.brandId) {
        const [brandRow] = await db.select({ userId: brands.userId }).from(brands).where(eq(brands.id, deal.brandId)).limit(1)
        if (brandRow?.userId) {
          await createNotification({
            userId: brandRow.userId,
            type: 'review_requested',
            content: `${auth.senderName} submitted work and requested review.`,
            linkUrl: `/deals/${id}/brand-review`,
          })
        }
      }

      return NextResponse.json({ ok: true, status: 'submitted' })
    }

    if (action === 'mark_reviewed') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can review submissions.' }, { status: 403 })
      }
      await db.update(deals).set({ status: 'reviewed', updatedAt: new Date() }).where(eq(deals.id, id))
      await insertSystemMessage(id, auth.user.id, 'review', 'Submission reviewed and approved.')

      if (deal.creatorId) {
        const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
        if (creatorRow?.userId) {
          await createNotification({
            userId: creatorRow.userId,
            type: 'deal_update',
            content: `${auth.senderName} approved your submission.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }
      return NextResponse.json({ ok: true, status: 'reviewed' })
    }

    if (action === 'request_revision') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can request revisions.' }, { status: 403 })
      }
      const notes = String(body?.notes || '').trim() || 'Please review the feedback and resubmit.'
      await db.update(deals).set({ status: 'in_progress', updatedAt: new Date() }).where(eq(deals.id, id))
      await insertSystemMessage(id, auth.user.id, 'revision', `Revision requested: ${notes}`)

      if (deal.creatorId) {
        const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
        if (creatorRow?.userId) {
          await createNotification({
            userId: creatorRow.userId,
            type: 'deal_update',
            content: `${auth.senderName} requested a revision: ${notes.slice(0, 100)}`,
            linkUrl: `/deals/${id}`,
          })
        }
      }
      return NextResponse.json({ ok: true, status: 'in_progress' })
    }

    if (action === 'mark_paid') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can mark deals paid.' }, { status: 403 })
      }
      await db.update(deals).set({ status: 'paid', updatedAt: new Date() }).where(eq(deals.id, id))
      await insertSystemMessage(id, auth.user.id, 'payment', 'Payment marked as sent.')

      if (deal.creatorId) {
        const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
        if (creatorRow?.userId) {
          await createNotification({
            userId: creatorRow.userId,
            type: 'payment_received',
            content: `${auth.senderName} marked this deal as paid.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }
      return NextResponse.json({ ok: true, status: 'paid' })
    }

    if (action === 'mark_complete') {
      if (auth.role !== 'brand') {
        return NextResponse.json({ error: 'Only brands can close deals.' }, { status: 403 })
      }
      await db.update(deals).set({ status: 'complete', updatedAt: new Date() }).where(eq(deals.id, id))
      await insertSystemMessage(id, auth.user.id, 'complete', 'Deal marked complete.')

      if (deal.creatorId) {
        const [creatorRow] = await db.select({ userId: creators.userId }).from(creators).where(eq(creators.id, deal.creatorId)).limit(1)
        if (creatorRow?.userId) {
          await createNotification({
            userId: creatorRow.userId,
            type: 'deal_update',
            content: `${auth.senderName} marked the deal complete.`,
            linkUrl: `/deals/${id}`,
          })
        }
      }
      return NextResponse.json({ ok: true, status: 'complete' })
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not update deal.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
