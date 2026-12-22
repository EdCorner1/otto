import Stripe from 'stripe'

export type PlanId = 'brand_starter' | 'brand_growth' | 'creator_pro'

export interface BillingPlan {
  id: PlanId
  name: string
  audience: 'brand' | 'creator'
  priceMonthly: number
  priceLabel: string
  description: string
  badge?: string
  features: string[]
  priceEnvKey: 'STRIPE_PRICE_BRAND_STARTER' | 'STRIPE_PRICE_BRAND_GROWTH' | 'STRIPE_PRICE_CREATOR_PRO'
}

export const BILLING_PLANS: Record<PlanId, BillingPlan> = {
  brand_starter: {
    id: 'brand_starter',
    name: 'Brand Starter',
    audience: 'brand',
    priceMonthly: 149,
    priceLabel: '$149',
    description: 'For growing tech teams running regular UGC sprints.',
    features: [
      'Up to 5 active campaign briefs',
      'Direct creator messaging & deal rooms',
      'Deliverable review & approval workflow',
      'Standard creator discovery filters',
    ],
    priceEnvKey: 'STRIPE_PRICE_BRAND_STARTER',
  },
  brand_growth: {
    id: 'brand_growth',
    name: 'Brand Growth',
    audience: 'brand',
    priceMonthly: 349,
    priceLabel: '$349',
    description: 'For high-velocity growth teams scaling paid UGC creative.',
    badge: 'Most popular',
    features: [
      'Unlimited active campaign briefs',
      'Priority creator matching & invites',
      'Multi-deliverable deal tracking',
      'Dedicated onboarding & support',
    ],
    priceEnvKey: 'STRIPE_PRICE_BRAND_GROWTH',
  },
  creator_pro: {
    id: 'creator_pro',
    name: 'Creator Pro',
    audience: 'creator',
    priceMonthly: 29,
    priceLabel: '$29',
    description: 'Stand out to top tech brands and close more paid briefs.',
    badge: 'Pro',
    features: [
      'Featured placement in creator discovery',
      'Unlimited portfolio video showcases',
      'Priority badge on job applications',
      'Custom booking link & rate card',
    ],
    priceEnvKey: 'STRIPE_PRICE_CREATOR_PRO',
  },
}

export const BILLING_PLAN_LIST: BillingPlan[] = [
  BILLING_PLANS.brand_starter,
  BILLING_PLANS.brand_growth,
  BILLING_PLANS.creator_pro,
]

let cachedStripe: Stripe | null = null

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.trim().length > 0)
}

export function getStripe(): Stripe {
  if (cachedStripe) return cachedStripe

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim()
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured.')
  }

  cachedStripe = new Stripe(secretKey)
  return cachedStripe
}

export function getPriceIdForPlan(planId: PlanId): string | null {
  const plan = BILLING_PLANS[planId]
  if (!plan) return null
  const value = process.env[plan.priceEnvKey]?.trim()
  return value && value.length > 0 ? value : null
}

export function getPlanIdForPriceId(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null
  for (const plan of BILLING_PLAN_LIST) {
    const envVal = process.env[plan.priceEnvKey]?.trim()
    if (envVal && envVal === priceId) {
      return plan.id
    }
  }
  return null
}

export function isPlanId(value: string): value is PlanId {
  return value === 'brand_starter' || value === 'brand_growth' || value === 'creator_pro'
}
