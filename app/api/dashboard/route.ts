import { NextRequest, NextResponse } from 'next/server'
import { desc, eq, inArray } from 'drizzle-orm'
import {
  applications,
  brands,
  creators,
  creatorSocials,
  creatorTags,
  db,
  deals,
  jobs,
  messages,
  notifications,
  user as userTable,
} from '@/db'
import { requireUser, UnauthorizedError } from '@/lib/session'

export const runtime = 'nodejs'

type ActivityItem = {
  id: string
  type: 'deal' | 'application' | 'message' | 'notification'
  title: string
  description: string
  created_at: string
  href: string
}

function asMoney(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function startOfMonth(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

function isSettledStatus(status: string): boolean {
  return ['paid', 'complete'].includes(status)
}

function isPendingStatus(status: string): boolean {
  return [
    'proposed',
    'application_sent',
    'under_review',
    'offered',
    'accepted',
    'in_progress',
    'submitted',
    'reviewed',
    'approved',
  ].includes(status)
}

function isActiveDealStatus(status: string): boolean {
  return !['complete', 'archived', 'cancelled', 'declined'].includes(status)
}

async function resolveSenderNames(senderIds: string[]): Promise<Map<string, string>> {
  const uniqueIds = Array.from(new Set(senderIds.filter(Boolean)))
  const map = new Map<string, string>()
  if (!uniqueIds.length) return map

  const [userRows, brandRows, creatorRows] = await Promise.all([
    db.select({ id: userTable.id, name: userTable.name, email: userTable.email }).from(userTable).where(inArray(userTable.id, uniqueIds)),
    db.select({ userId: brands.userId, companyName: brands.companyName }).from(brands).where(inArray(brands.userId, uniqueIds)),
    db.select({ userId: creators.userId, displayName: creators.displayName }).from(creators).where(inArray(creators.userId, uniqueIds)),
  ])

  for (const row of userRows) {
    map.set(row.id, row.name || row.email.split('@')[0] || 'Teammate')
  }
  for (const row of brandRows) {
    if (row.companyName) map.set(row.userId, row.companyName)
  }
  for (const row of creatorRows) {
    if (row.displayName) map.set(row.userId, row.displayName)
  }

  return map
}

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser(request.headers)

    const [[dbUser], [brandRow], [creatorRow], notifRows] = await Promise.all([
      db.select({ id: userTable.id, role: userTable.role, name: userTable.name, email: userTable.email, image: userTable.image }).from(userTable).where(eq(userTable.id, currentUser.id)).limit(1),
      db.select({ id: brands.id, userId: brands.userId, companyName: brands.companyName, logoUrl: brands.logoUrl }).from(brands).where(eq(brands.userId, currentUser.id)).limit(1),
      db.select({
        id: creators.id,
        userId: creators.userId,
        displayName: creators.displayName,
        handle: creators.handle,
        avatarUrl: creators.avatarUrl,
        niche: creators.niche,
        skills: creators.skills,
      }).from(creators).where(eq(creators.userId, currentUser.id)).limit(1),
      db
        .select({
          id: notifications.id,
          type: notifications.type,
          content: notifications.content,
          createdAt: notifications.createdAt,
          linkUrl: notifications.linkUrl,
        })
        .from(notifications)
        .where(eq(notifications.userId, currentUser.id))
        .orderBy(desc(notifications.createdAt))
        .limit(20),
    ])

    const role = dbUser?.role === 'brand' || (!dbUser?.role && brandRow && !creatorRow) ? 'brand' : 'creator'
    const fallbackName = dbUser?.name || currentUser.name || currentUser.email.split('@')[0] || 'there'
    const welcomeName =
      role === 'brand'
        ? brandRow?.companyName || fallbackName
        : creatorRow?.displayName || fallbackName

    const monthStart = startOfMonth()

    if (role === 'creator') {
      if (!creatorRow?.id) {
        return NextResponse.json({
          role: 'creator',
          welcomeName,
          handle: null,
          avatarUrl: dbUser?.image || null,
          creator: {
            activeDeals: { count: 0, items: [] },
            applications: { count: 0, items: [] },
            opportunities: { count: 0, items: [] },
            earnings: { total: 0, thisMonth: 0, pending: 0 },
            activity: notifRows.slice(0, 5).map(
              (item): ActivityItem => ({
                id: `notification-${item.id}`,
                type: 'notification',
                title: 'Notification',
                description: item.content || 'New update',
                created_at: item.createdAt.toISOString(),
                href: item.linkUrl || '/notifications',
              })
            ),
          },
        })
      }

      const creatorId = creatorRow.id

      const [dealRows, applicationRows, openJobRows, tagRows, socialRows] = await Promise.all([
        db
          .select({
            id: deals.id,
            status: deals.status,
            budget: deals.budget,
            amount: deals.amount,
            createdAt: deals.createdAt,
            jobTitle: jobs.title,
            brandName: brands.companyName,
          })
          .from(deals)
          .leftJoin(jobs, eq(deals.jobId, jobs.id))
          .leftJoin(brands, eq(deals.brandId, brands.id))
          .where(eq(deals.creatorId, creatorId))
          .orderBy(desc(deals.createdAt))
          .limit(40),
        db
          .select({
            id: applications.id,
            status: applications.status,
            createdAt: applications.createdAt,
            jobId: applications.jobId,
            jobTitle: jobs.title,
            brandName: brands.companyName,
          })
          .from(applications)
          .leftJoin(jobs, eq(applications.jobId, jobs.id))
          .leftJoin(brands, eq(jobs.brandId, brands.id))
          .where(eq(applications.creatorId, creatorId))
          .orderBy(desc(applications.createdAt))
          .limit(30),
        db
          .select({
            id: jobs.id,
            title: jobs.title,
            status: jobs.status,
            budgetRange: jobs.budgetRange,
            timeline: jobs.timeline,
            platforms: jobs.platforms,
            category: jobs.category,
            createdAt: jobs.createdAt,
            brandName: brands.companyName,
          })
          .from(jobs)
          .leftJoin(brands, eq(jobs.brandId, brands.id))
          .where(eq(jobs.status, 'open'))
          .orderBy(desc(jobs.createdAt))
          .limit(40),
        db.select({ tag: creatorTags.tag }).from(creatorTags).where(eq(creatorTags.creatorId, creatorId)),
        db.select({ platform: creatorSocials.platform }).from(creatorSocials).where(eq(creatorSocials.creatorId, creatorId)),
      ])

      const profileTokens = new Set<string>()
      for (const skill of creatorRow.skills || []) {
        if (skill?.trim()) profileTokens.add(skill.toLowerCase().trim())
      }
      if (creatorRow.niche?.trim()) profileTokens.add(creatorRow.niche.toLowerCase().trim())
      for (const t of tagRows) {
        if (t.tag.startsWith('niche:')) profileTokens.add(t.tag.replace('niche:', '').trim().toLowerCase())
        if (t.tag.startsWith('skill:')) profileTokens.add(t.tag.replace('skill:', '').trim().toLowerCase())
      }
      for (const s of socialRows) {
        if (s.platform) profileTokens.add(s.platform.toLowerCase().trim())
      }

      const scoredOpportunities = openJobRows
        .map((job) => {
          const haystack = [job.title || '', job.category || '', ...(job.platforms || [])].join(' ').toLowerCase()
          let score = 0
          profileTokens.forEach((token) => {
            if (token && haystack.includes(token)) score += 1
          })
          return { job, score }
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((item) => item.job)

      const activeDealsList = dealRows.filter((deal) => isActiveDealStatus(deal.status))
      const creatorDeals = activeDealsList.slice(0, 5).map((deal) => ({
        id: deal.id,
        title: deal.jobTitle || 'Untitled deal',
        brandName: deal.brandName || 'Brand',
        status: deal.status,
        value: deal.budget ?? deal.amount ?? null,
      }))

      const creatorApplications = applicationRows.slice(0, 5).map((app) => ({
        id: app.id,
        jobId: app.jobId,
        jobTitle: app.jobTitle || 'Untitled brief',
        brandName: app.brandName || 'Brand',
        appliedAt: app.createdAt.toISOString(),
        status: app.status,
      }))

      const creatorOpportunities = scoredOpportunities.map((job) => ({
        id: job.id,
        title: job.title,
        brandName: job.brandName || 'Brand',
        budgetRange: job.budgetRange,
        timeline: job.timeline,
      }))

      const totalEarned = dealRows.reduce(
        (sum, deal) => (isSettledStatus(deal.status) ? sum + asMoney(deal.budget ?? deal.amount) : sum),
        0
      )
      const earnedThisMonth = dealRows.reduce(
        (sum, deal) =>
          isSettledStatus(deal.status) && deal.createdAt >= monthStart
            ? sum + asMoney(deal.budget ?? deal.amount)
            : sum,
        0
      )
      const pendingPayment = dealRows.reduce(
        (sum, deal) => (isPendingStatus(deal.status) ? sum + asMoney(deal.budget ?? deal.amount) : sum),
        0
      )

      const dealIds = dealRows.map((d) => d.id)
      const recentMessages = dealIds.length
        ? await db
            .select({
              id: messages.id,
              dealId: messages.dealId,
              senderId: messages.senderId,
              content: messages.content,
              createdAt: messages.createdAt,
            })
            .from(messages)
            .where(inArray(messages.dealId, dealIds))
            .orderBy(desc(messages.createdAt))
            .limit(15)
        : []

      const senderNames = await resolveSenderNames(recentMessages.map((m) => m.senderId))

      const activity: ActivityItem[] = [
        ...dealRows.slice(0, 8).map(
          (deal): ActivityItem => ({
            id: `deal-${deal.id}`,
            type: 'deal',
            title: `Deal ${deal.status.replace(/_/g, ' ')}`,
            description: `${deal.jobTitle || 'Untitled deal'} · ${deal.brandName || 'Brand'}`,
            created_at: deal.createdAt.toISOString(),
            href: `/deals/${deal.id}`,
          })
        ),
        ...recentMessages.map(
          (msg): ActivityItem => ({
            id: `message-${msg.id}`,
            type: 'message',
            title: `New message from ${senderNames.get(msg.senderId) || 'Teammate'}`,
            description: msg.content.slice(0, 90),
            created_at: msg.createdAt.toISOString(),
            href: `/messages/${msg.dealId}`,
          })
        ),
        ...notifRows.map(
          (item): ActivityItem => ({
            id: `notification-${item.id}`,
            type: 'notification',
            title: 'Notification',
            description: item.content || 'New update',
            created_at: item.createdAt.toISOString(),
            href: item.linkUrl || '/notifications',
          })
        ),
      ]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 6)

      return NextResponse.json({
        role: 'creator',
        welcomeName,
        handle: creatorRow.handle || null,
        avatarUrl: creatorRow.avatarUrl || dbUser?.image || null,
        creator: {
          activeDeals: { count: activeDealsList.length, items: creatorDeals },
          applications: { count: applicationRows.length, items: creatorApplications },
          opportunities: { count: creatorOpportunities.length, items: creatorOpportunities },
          earnings: {
            total: totalEarned,
            thisMonth: earnedThisMonth,
            pending: pendingPayment,
          },
          activity,
        },
      })
    }

    // Brand role
    if (!brandRow?.id) {
      return NextResponse.json({
        role: 'brand',
        welcomeName,
        handle: null,
        avatarUrl: dbUser?.image || null,
        brand: {
          activeBriefs: { count: 0, items: [] },
          applicationsToReview: { count: 0, items: [] },
          spend: { total: 0, thisMonth: 0 },
          activity: notifRows.slice(0, 5).map(
            (item): ActivityItem => ({
              id: `notification-${item.id}`,
              type: 'notification',
              title: 'Notification',
              description: item.content || 'New update',
              created_at: item.createdAt.toISOString(),
              href: item.linkUrl || '/notifications',
            })
          ),
        },
      })
    }

    const brandId = brandRow.id

    const [jobRows, dealRows] = await Promise.all([
      db
        .select({
          id: jobs.id,
          title: jobs.title,
          status: jobs.status,
          createdAt: jobs.createdAt,
        })
        .from(jobs)
        .where(eq(jobs.brandId, brandId))
        .orderBy(desc(jobs.createdAt))
        .limit(40),
      db
        .select({
          id: deals.id,
          status: deals.status,
          budget: deals.budget,
          amount: deals.amount,
          createdAt: deals.createdAt,
          jobTitle: jobs.title,
          creatorName: creators.displayName,
        })
        .from(deals)
        .leftJoin(jobs, eq(deals.jobId, jobs.id))
        .leftJoin(creators, eq(deals.creatorId, creators.id))
        .where(eq(deals.brandId, brandId))
        .orderBy(desc(deals.createdAt))
        .limit(40),
    ])

    const jobIds = jobRows.map((j) => j.id)
    const appRows = jobIds.length
      ? await db
          .select({
            id: applications.id,
            status: applications.status,
            message: applications.message,
            createdAt: applications.createdAt,
            jobId: applications.jobId,
            creatorId: applications.creatorId,
            creatorName: creators.displayName,
            creatorAvatar: creators.avatarUrl,
            jobTitle: jobs.title,
          })
          .from(applications)
          .leftJoin(creators, eq(applications.creatorId, creators.id))
          .leftJoin(jobs, eq(applications.jobId, jobs.id))
          .where(inArray(applications.jobId, jobIds))
          .orderBy(desc(applications.createdAt))
          .limit(60)
      : []

    const appCountByJobId = new Map<string, number>()
    for (const app of appRows) {
      appCountByJobId.set(app.jobId, (appCountByJobId.get(app.jobId) || 0) + 1)
    }

    const activeJobs = jobRows.filter((j) => ['open', 'filled'].includes(j.status))
    const brandJobs = activeJobs.slice(0, 5).map((job) => ({
      id: job.id,
      title: job.title,
      status: job.status,
      applicationCount: appCountByJobId.get(job.id) || 0,
    }))

    const pendingApps = appRows.filter((a) => a.status === 'pending')
    const reviewItems = pendingApps.slice(0, 5).map((app) => ({
      id: app.id,
      jobId: app.jobId,
      creatorId: app.creatorId,
      creatorName: app.creatorName || 'Creator',
      creatorAvatar: app.creatorAvatar || null,
      jobTitle: app.jobTitle || 'Untitled brief',
      pitchSnippet: (app.message || '').slice(0, 120),
    }))

    const totalSpent = dealRows.reduce(
      (sum, deal) => (isSettledStatus(deal.status) ? sum + asMoney(deal.budget ?? deal.amount) : sum),
      0
    )
    const spentThisMonth = dealRows.reduce(
      (sum, deal) =>
        isSettledStatus(deal.status) && deal.createdAt >= monthStart
          ? sum + asMoney(deal.budget ?? deal.amount)
          : sum,
      0
    )

    const dealIds = dealRows.map((d) => d.id)
    const recentMessages = dealIds.length
      ? await db
          .select({
            id: messages.id,
            dealId: messages.dealId,
            senderId: messages.senderId,
            content: messages.content,
            createdAt: messages.createdAt,
          })
          .from(messages)
          .where(inArray(messages.dealId, dealIds))
          .orderBy(desc(messages.createdAt))
          .limit(15)
      : []

    const senderNames = await resolveSenderNames(recentMessages.map((m) => m.senderId))

    const activity: ActivityItem[] = [
      ...dealRows.slice(0, 8).map(
        (deal): ActivityItem => ({
          id: `deal-${deal.id}`,
          type: 'deal',
          title: `Deal ${deal.status.replace(/_/g, ' ')}`,
          description: `${deal.jobTitle || 'Untitled deal'} · ${deal.creatorName || 'Creator'}`,
          created_at: deal.createdAt.toISOString(),
          href: `/deals/${deal.id}`,
        })
      ),
      ...appRows.slice(0, 8).map(
        (app): ActivityItem => ({
          id: `application-${app.id}`,
          type: 'application',
          title: 'New application',
          description: `${app.creatorName || 'Creator'} · ${app.jobTitle || 'Untitled brief'}`,
          created_at: app.createdAt.toISOString(),
          href: `/jobs/${app.jobId}/manage`,
        })
      ),
      ...recentMessages.map(
        (msg): ActivityItem => ({
          id: `message-${msg.id}`,
          type: 'message',
          title: `New message from ${senderNames.get(msg.senderId) || 'Teammate'}`,
          description: msg.content.slice(0, 90),
          created_at: msg.createdAt.toISOString(),
          href: `/messages/${msg.dealId}`,
        })
      ),
      ...notifRows.map(
        (item): ActivityItem => ({
          id: `notification-${item.id}`,
          type: 'notification',
          title: 'Notification',
          description: item.content || 'New update',
          created_at: item.createdAt.toISOString(),
          href: item.linkUrl || '/notifications',
        })
      ),
    ]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 6)

    return NextResponse.json({
      role: 'brand',
      welcomeName,
      handle: null,
      avatarUrl: brandRow.logoUrl || dbUser?.image || null,
      brand: {
        activeBriefs: { count: activeJobs.length, items: brandJobs },
        applicationsToReview: {
          count: pendingApps.length,
          items: reviewItems,
        },
        spend: {
          total: totalSpent,
          thisMonth: spentThisMonth,
        },
        activity,
      },
    })
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    const message = error instanceof Error ? error.message : 'Could not load dashboard.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
