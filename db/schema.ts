import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export type UserRole = 'creator' | 'brand'
export type SubscriptionStatus =
  | 'free'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'unpaid'

// ---------------------------------------------------------------------------
// Better Auth Core Tables
// ---------------------------------------------------------------------------

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    role: text('role').$type<UserRole>().notNull().default('creator'),
    onboardingStep: integer('onboarding_step').notNull().default(1),
    onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
    stripeCustomerId: text('stripe_customer_id'),
    subscriptionStatus: text('subscription_status').$type<SubscriptionStatus>().default('free'),
    subscriptionPlan: text('subscription_plan').default('free'),
    subscriptionPeriodEnd: timestamp('subscription_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('user_role_idx').on(table.role),
    index('user_stripe_customer_idx').on(table.stripeCustomerId),
  ]
)

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_id_idx').on(table.userId)]
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('account_user_id_idx').on(table.userId),
    uniqueIndex('account_provider_account_uidx').on(table.providerId, table.accountId),
  ]
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)]
)

// ---------------------------------------------------------------------------
// Otto Domain Tables
// ---------------------------------------------------------------------------

export const creators = pgTable(
  'creators',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    handle: text('handle').unique(),
    displayName: text('display_name'),
    headline: text('headline'),
    bio: text('bio'),
    avatarUrl: text('avatar_url'),
    availability: text('availability').default('open'),
    hourlyRate: numeric('hourly_rate', { precision: 10, scale: 2 }),
    niche: text('niche'),
    skills: text('skills').array(),
    bookingUrl: text('booking_url'),
    profileViews: integer('profile_views').notNull().default(0),
    stripeCustomerId: text('stripe_customer_id'),
    subscriptionStatus: text('subscription_status').$type<SubscriptionStatus>().default('free'),
    subscriptionPlan: text('subscription_plan').default('free'),
    subscriptionPeriodEnd: timestamp('subscription_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('creators_handle_idx').on(table.handle),
    index('creators_created_at_idx').on(table.createdAt),
    index('creators_stripe_customer_idx').on(table.stripeCustomerId),
  ]
)

export const brands = pgTable(
  'brands',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    companyName: text('company_name').notNull(),
    logoUrl: text('logo_url'),
    bio: text('bio'),
    industry: text('industry'),
    website: text('website'),
    brandSlug: text('brand_slug').unique(),
    isPublic: boolean('is_public').notNull().default(true),
    stripeCustomerId: text('stripe_customer_id'),
    subscriptionStatus: text('subscription_status').$type<SubscriptionStatus>().default('free'),
    subscriptionPlan: text('subscription_plan').default('free'),
    subscriptionPeriodEnd: timestamp('subscription_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('brands_slug_idx').on(table.brandSlug),
    index('brands_stripe_customer_idx').on(table.stripeCustomerId),
  ]
)

export const portfolioItems = pgTable(
  'portfolio_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    videoUrl: text('video_url'),
    title: text('title'),
    type: text('type').notNull().default('video'),
    platform: text('platform'),
    category: text('category'),
    caption: text('caption'),
    thumbnailUrl: text('thumbnail_url'),
    sortOrder: integer('sort_order').notNull().default(0),
    views: integer('views').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('portfolio_items_creator_idx').on(table.creatorId),
    index('portfolio_items_sort_idx').on(table.creatorId, table.sortOrder),
  ]
)

export const creatorTags = pgTable(
  'creator_tags',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    tag: text('tag').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('creator_tags_creator_idx').on(table.creatorId),
    index('creator_tags_tag_idx').on(table.tag),
  ]
)

export const creatorSocials = pgTable(
  'creator_socials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(),
    url: text('url').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('creator_socials_creator_idx').on(table.creatorId)]
)

export const creatorRateCards = pgTable(
  'creator_rate_cards',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    rateName: text('rate_name').notNull(),
    ratePrice: text('rate_price').notNull(),
    rateDesc: text('rate_desc').notNull().default(''),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('creator_rate_cards_creator_idx').on(table.creatorId)]
)

export const creatorFunFacts = pgTable(
  'creator_fun_facts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    fact: text('fact').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('creator_fun_facts_creator_idx').on(table.creatorId)]
)

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    category: text('category'),
    platforms: text('platforms')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    deliverables: text('deliverables')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    budgetRange: text('budget_range'),
    budgetMin: integer('budget_min'),
    budgetMax: integer('budget_max'),
    timeline: text('timeline'),
    deadline: text('deadline'),
    status: text('status').notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('jobs_brand_idx').on(table.brandId),
    index('jobs_status_idx').on(table.status),
    index('jobs_created_at_idx').on(table.createdAt),
  ]
)

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    message: text('message'),
    proposedRate: integer('proposed_rate'),
    status: text('status').notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('applications_job_creator_uidx').on(table.jobId, table.creatorId),
    index('applications_creator_idx').on(table.creatorId),
    index('applications_status_idx').on(table.status),
  ]
)

export const deals = pgTable(
  'deals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jobId: uuid('job_id').references(() => jobs.id, { onDelete: 'set null' }),
    brandId: uuid('brand_id').references(() => brands.id, { onDelete: 'set null' }),
    creatorId: uuid('creator_id').references(() => creators.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('application_sent'),
    budget: integer('budget'),
    amount: integer('amount'),
    submittedUrl: text('submitted_url'),
    submittedNotes: text('submitted_notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('deals_brand_idx').on(table.brandId),
    index('deals_creator_idx').on(table.creatorId),
    index('deals_job_idx').on(table.jobId),
    index('deals_status_idx').on(table.status),
  ]
)

export const deliverables = pgTable(
  'deliverables',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => deals.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    driveLink: text('drive_link').notNull(),
    notes: text('notes'),
    status: text('status').notNull().default('submitted'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('deliverables_deal_idx').on(table.dealId),
    index('deliverables_creator_idx').on(table.creatorId),
  ]
)

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    dealId: uuid('deal_id')
      .notNull()
      .references(() => deals.id, { onDelete: 'cascade' }),
    senderId: text('sender_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('messages_deal_created_idx').on(table.dealId, table.createdAt),
    index('messages_sender_idx').on(table.senderId),
  ]
)

export const inquiries = pgTable(
  'inquiries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => creators.id, { onDelete: 'cascade' }),
    brandName: text('brand_name'),
    brandEmail: text('brand_email').notNull(),
    brandCompany: text('brand_company'),
    budget: text('budget'),
    timeline: text('timeline'),
    message: text('message'),
    status: text('status').notNull().default('pending'),
    dealId: uuid('deal_id').references(() => deals.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('inquiries_creator_idx').on(table.creatorId),
    index('inquiries_status_idx').on(table.status),
  ]
)

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    content: text('content').notNull(),
    linkUrl: text('link_url'),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notifications_user_read_idx').on(table.userId, table.read),
    index('notifications_user_created_idx').on(table.userId, table.createdAt),
  ]
)

export const waitlist = pgTable(
  'waitlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    role: text('role').$type<UserRole>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('waitlist_role_idx').on(table.role)]
)

export const waitlistProfiles = pgTable(
  'waitlist_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email'),
    role: text('role').$type<UserRole>().notNull(),
    answers: jsonb('answers'),
    rawPayload: jsonb('raw_payload'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('waitlist_profiles_email_idx').on(table.email)]
)

export const feedbackIdeas = pgTable(
  'feedback_ideas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    idea: text('idea').notNull(),
    role: text('role').$type<UserRole>(),
    email: text('email'),
    page: text('page').notNull().default('unknown'),
    userAgent: text('user_agent'),
    rawPayload: jsonb('raw_payload'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('feedback_ideas_page_idx').on(table.page)]
)

export const feedbackRoadmapReactions = pgTable(
  'feedback_roadmap_reactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cardId: text('card_id').notNull(),
    vote: text('vote').notNull(),
    role: text('role').$type<UserRole>(),
    email: text('email'),
    page: text('page').notNull().default('home-roadmap'),
    userAgent: text('user_agent'),
    rawPayload: jsonb('raw_payload'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('feedback_roadmap_page_card_idx').on(table.page, table.cardId)]
)

export const mediaAssets = pgTable(
  'media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pathname: text('pathname').notNull().unique(),
    contentType: text('content_type').notNull().default('application/octet-stream'),
    dataBase64: text('data_base64').notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('media_assets_pathname_idx').on(table.pathname)]
)

// ---------------------------------------------------------------------------
// Drizzle Relations
// ---------------------------------------------------------------------------

export const userRelations = relations(user, ({ one, many }) => ({
  sessions: many(session),
  accounts: many(account),
  creator: one(creators, {
    fields: [user.id],
    references: [creators.userId],
  }),
  brand: one(brands, {
    fields: [user.id],
    references: [brands.userId],
  }),
  messages: many(messages),
  notifications: many(notifications),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}))

export const creatorsRelations = relations(creators, ({ one, many }) => ({
  user: one(user, {
    fields: [creators.userId],
    references: [user.id],
  }),
  portfolioItems: many(portfolioItems),
  tags: many(creatorTags),
  socials: many(creatorSocials),
  rateCards: many(creatorRateCards),
  funFacts: many(creatorFunFacts),
  applications: many(applications),
  deals: many(deals),
  deliverables: many(deliverables),
  inquiries: many(inquiries),
}))

export const brandsRelations = relations(brands, ({ one, many }) => ({
  user: one(user, {
    fields: [brands.userId],
    references: [user.id],
  }),
  jobs: many(jobs),
  deals: many(deals),
}))

export const portfolioItemsRelations = relations(portfolioItems, ({ one }) => ({
  creator: one(creators, {
    fields: [portfolioItems.creatorId],
    references: [creators.id],
  }),
}))

export const creatorTagsRelations = relations(creatorTags, ({ one }) => ({
  creator: one(creators, {
    fields: [creatorTags.creatorId],
    references: [creators.id],
  }),
}))

export const creatorSocialsRelations = relations(creatorSocials, ({ one }) => ({
  creator: one(creators, {
    fields: [creatorSocials.creatorId],
    references: [creators.id],
  }),
}))

export const creatorRateCardsRelations = relations(creatorRateCards, ({ one }) => ({
  creator: one(creators, {
    fields: [creatorRateCards.creatorId],
    references: [creators.id],
  }),
}))

export const creatorFunFactsRelations = relations(creatorFunFacts, ({ one }) => ({
  creator: one(creators, {
    fields: [creatorFunFacts.creatorId],
    references: [creators.id],
  }),
}))

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  brand: one(brands, {
    fields: [jobs.brandId],
    references: [brands.id],
  }),
  applications: many(applications),
  deals: many(deals),
}))

export const applicationsRelations = relations(applications, ({ one }) => ({
  job: one(jobs, {
    fields: [applications.jobId],
    references: [jobs.id],
  }),
  creator: one(creators, {
    fields: [applications.creatorId],
    references: [creators.id],
  }),
}))

export const dealsRelations = relations(deals, ({ one, many }) => ({
  job: one(jobs, {
    fields: [deals.jobId],
    references: [jobs.id],
  }),
  brand: one(brands, {
    fields: [deals.brandId],
    references: [brands.id],
  }),
  creator: one(creators, {
    fields: [deals.creatorId],
    references: [creators.id],
  }),
  deliverables: many(deliverables),
  messages: many(messages),
  inquiries: many(inquiries),
}))

export const deliverablesRelations = relations(deliverables, ({ one }) => ({
  deal: one(deals, {
    fields: [deliverables.dealId],
    references: [deals.id],
  }),
  creator: one(creators, {
    fields: [deliverables.creatorId],
    references: [creators.id],
  }),
}))

export const messagesRelations = relations(messages, ({ one }) => ({
  deal: one(deals, {
    fields: [messages.dealId],
    references: [deals.id],
  }),
  sender: one(user, {
    fields: [messages.senderId],
    references: [user.id],
  }),
}))

export const inquiriesRelations = relations(inquiries, ({ one }) => ({
  creator: one(creators, {
    fields: [inquiries.creatorId],
    references: [creators.id],
  }),
  deal: one(deals, {
    fields: [inquiries.dealId],
    references: [deals.id],
  }),
}))

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(user, {
    fields: [notifications.userId],
    references: [user.id],
  }),
}))

export const schema = {
  user,
  session,
  account,
  verification,
  creators,
  brands,
  portfolioItems,
  creatorTags,
  creatorSocials,
  creatorRateCards,
  creatorFunFacts,
  jobs,
  applications,
  deals,
  deliverables,
  messages,
  inquiries,
  notifications,
  waitlist,
  waitlistProfiles,
  feedbackIdeas,
  feedbackRoadmapReactions,
  mediaAssets,
  userRelations,
  sessionRelations,
  accountRelations,
  creatorsRelations,
  brandsRelations,
  portfolioItemsRelations,
  creatorTagsRelations,
  creatorSocialsRelations,
  creatorRateCardsRelations,
  creatorFunFactsRelations,
  jobsRelations,
  applicationsRelations,
  dealsRelations,
  deliverablesRelations,
  messagesRelations,
  inquiriesRelations,
  notificationsRelations,
}
