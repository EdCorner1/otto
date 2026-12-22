import { NextRequest, NextResponse } from 'next/server'
import { desc, eq, inArray } from 'drizzle-orm'
import { brands, creators, db, deals, jobs, messages } from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const [[brandRow], [creatorRow]] = await Promise.all([
      db.select({ id: brands.id }).from(brands).where(eq(brands.userId, currentUser.id)).limit(1),
      db.select({ id: creators.id }).from(creators).where(eq(creators.userId, currentUser.id)).limit(1),
    ])

    const role = currentUser.role === 'brand' || (brandRow && !creatorRow) ? 'brand' : 'creator'
    const isBrand = role === 'brand'
    const profileId = isBrand ? brandRow?.id : creatorRow?.id

    if (!profileId) {
      return NextResponse.json({ deals: [], role })
    }

    const rows = await db
      .select({
        id: deals.id,
        job_id: deals.jobId,
        brand_id: deals.brandId,
        creator_id: deals.creatorId,
        status: deals.status,
        budget: deals.budget,
        amount: deals.amount,
        submitted_url: deals.submittedUrl,
        submitted_notes: deals.submittedNotes,
        created_at: deals.createdAt,
        updated_at: deals.updatedAt,
        job_title: jobs.title,
        brand_company_name: brands.companyName,
        brand_logo_url: brands.logoUrl,
        creator_display_name: creators.displayName,
        creator_avatar_url: creators.avatarUrl,
      })
      .from(deals)
      .leftJoin(jobs, eq(deals.jobId, jobs.id))
      .leftJoin(brands, eq(deals.brandId, brands.id))
      .leftJoin(creators, eq(deals.creatorId, creators.id))
      .where(isBrand ? eq(deals.brandId, profileId) : eq(deals.creatorId, profileId))
      .orderBy(desc(deals.updatedAt))

    const dealIds = rows.map((r) => r.id)
    const latestMsgByDeal = new Map<string, { content: string; created_at: string }>()

    if (dealIds.length > 0) {
      const msgRows = await db
        .select({
          dealId: messages.dealId,
          content: messages.content,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(inArray(messages.dealId, dealIds))
        .orderBy(desc(messages.createdAt))
        .limit(300)

      for (const m of msgRows) {
        if (!latestMsgByDeal.has(m.dealId)) {
          latestMsgByDeal.set(m.dealId, {
            content: m.content,
            created_at: m.createdAt.toISOString(),
          })
        }
      }
    }

    return NextResponse.json({
      role,
      deals: rows.map((row) => ({
        id: row.id,
        job_id: row.job_id,
        brand_id: row.brand_id,
        creator_id: row.creator_id,
        status: row.status,
        budget: row.budget,
        amount: row.amount,
        value: row.budget ?? row.amount ?? null,
        submitted_url: row.submitted_url,
        submitted_notes: row.submitted_notes,
        created_at: row.created_at.toISOString(),
        updated_at: row.updated_at.toISOString(),
        jobs: row.job_title ? { title: row.job_title } : null,
        brands: row.brand_company_name
          ? { company_name: row.brand_company_name, logo_url: row.brand_logo_url }
          : null,
        creators: row.creator_display_name
          ? { display_name: row.creator_display_name, avatar_url: row.creator_avatar_url }
          : null,
        last_message: latestMsgByDeal.get(row.id) || null,
      })),
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not fetch deals.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
