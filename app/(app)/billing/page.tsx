'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, Check, CreditCard, ExternalLink, Sparkles } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  SkeletonCard,
} from '@/components/ui'

type PlanInfo = {
  id: 'brand_starter' | 'brand_growth' | 'creator_pro'
  name: string
  audience: 'brand' | 'creator'
  priceMonthly: number
  priceLabel: string
  description: string
  badge?: string
  features: string[]
  configured: boolean
}

type BillingState = {
  stripeConfigured: boolean
  role: 'brand' | 'creator'
  subscription: {
    plan: string
    status: string
    periodEnd: string | null
    hasStripeCustomer: boolean
  }
  plans: PlanInfo[]
}

function statusVariant(status: string): 'success' | 'warning' | 'danger' | 'default' {
  if (status === 'active' || status === 'trialing') return 'success'
  if (status === 'past_due' || status === 'incomplete') return 'warning'
  if (status === 'canceled' || status === 'unpaid') return 'danger'
  return 'default'
}

function BillingPageContent() {
  const searchParams = useSearchParams()
  const checkoutStatus = searchParams?.get('checkout')

  const [state, setState] = React.useState<BillingState | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [busyPlan, setBusyPlan] = React.useState<string | null>(null)
  const [portalBusy, setPortalBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    fetch('/api/billing/checkout', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json?.error || 'Could not load billing status.')
        return json as BillingState
      })
      .then((json) => {
        if (!cancelled) setState(json)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load billing.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const startCheckout = async (planId: string) => {
    setError(null)
    setBusyPlan(planId)
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json?.error || 'Could not start checkout.')
      }
      if (json.url) {
        window.location.href = json.url
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout.')
      setBusyPlan(null)
    }
  }

  const openPortal = async () => {
    setError(null)
    setPortalBusy(true)
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(json?.error || 'Could not open billing portal.')
      }
      if (json.url) {
        window.location.href = json.url
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open billing portal.')
      setPortalBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard lines={2} />
        <div className="grid gap-6 md:grid-cols-3">
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
          <SkeletonCard lines={5} />
        </div>
      </div>
    )
  }

  const currentPlanId = state?.subscription.plan || 'free'
  const currentStatus = state?.subscription.status || 'free'
  const currentPlanObj = state?.plans.find((p) => p.id === currentPlanId)

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-label">Subscription</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            Billing & plans
          </h1>
          <p className="mt-1 text-sm text-muted">
            Upgrade your workspace for unlimited briefs, priority creator matching, and pro tools.
          </p>
        </div>

        {state?.subscription.hasStripeCustomer ? (
          <Button
            variant="outline"
            loading={portalBusy}
            leftIcon={<CreditCard className="h-4 w-4" />}
            rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={openPortal}
          >
            Manage billing
          </Button>
        ) : null}
      </div>

      {/* Checkout Banners */}
      {checkoutStatus === 'success' ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <Check className="h-4 w-4 shrink-0" />
          <span>Checkout completed! Your subscription status will update automatically.</span>
        </div>
      ) : null}

      {checkoutStatus === 'cancelled' ? (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-muted">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>Checkout was cancelled. You have not been charged.</span>
        </div>
      ) : null}

      {!state?.stripeConfigured ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Stripe checkout is not configured in this environment yet.</p>
            <p className="mt-0.5 text-xs text-amber-800">
              Add <code className="font-mono">STRIPE_SECRET_KEY</code>,{' '}
              <code className="font-mono">STRIPE_WEBHOOK_SECRET</code>, and plan price IDs (
              <code className="font-mono">STRIPE_PRICE_BRAND_STARTER</code>,{' '}
              <code className="font-mono">STRIPE_PRICE_BRAND_GROWTH</code>,{' '}
              <code className="font-mono">STRIPE_PRICE_CREATOR_PRO</code>) to enable live upgrades.
            </p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Current Plan Summary */}
      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <p className="text-sm font-semibold text-muted">Current plan</p>
              <Badge variant={statusVariant(currentStatus)} size="sm" dot>
                {currentStatus.replace(/_/g, ' ')}
              </Badge>
            </div>
            <p className="mt-1 font-display text-2xl font-bold text-ink">
              {currentPlanObj ? currentPlanObj.name : 'Free'}
            </p>
            {state?.subscription.periodEnd ? (
              <p className="mt-1 text-xs text-muted">
                Current period ends{' '}
                {new Date(state.subscription.periodEnd).toLocaleDateString()}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">
                No active paid subscription on this account.
              </p>
            )}
          </div>

          {state?.subscription.hasStripeCustomer ? (
            <Button variant="secondary" loading={portalBusy} onClick={openPortal}>
              Open customer portal
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {/* Plan Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        {(state?.plans || []).map((plan) => {
          const isCurrent = currentPlanId === plan.id && ['active', 'trialing'].includes(currentStatus)
          const isHighlighted = plan.id === 'brand_growth'

          return (
            <Card
              key={plan.id}
              className={
                isHighlighted
                  ? 'border-ink ring-1 ring-ink/10 flex flex-col justify-between'
                  : 'flex flex-col justify-between'
              }
            >
              <div>
                <CardHeader
                  action={
                    plan.badge ? (
                      <Badge variant={isHighlighted ? 'accent' : 'outline'} size="sm">
                        {plan.badge}
                      </Badge>
                    ) : null
                  }
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {plan.audience === 'brand' ? 'For Brands' : 'For Creators'}
                  </p>
                  <CardTitle className="mt-1">{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold tracking-tight text-ink">
                      {plan.priceLabel}
                    </span>
                    <span className="text-sm text-muted">/month</span>
                  </div>

                  <ul className="space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-ink">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-ink">
                          <Check className="h-3 w-3" />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </div>

              <CardFooter className="mt-6">
                {isCurrent ? (
                  <Button fullWidth variant="secondary" disabled>
                    Current plan
                  </Button>
                ) : (
                  <Button
                    fullWidth
                    variant={isHighlighted ? 'primary' : 'outline'}
                    disabled={!plan.configured}
                    loading={busyPlan === plan.id}
                    leftIcon={<Sparkles className="h-4 w-4" />}
                    onClick={() => startCheckout(plan.id)}
                  >
                    {plan.configured ? `Upgrade to ${plan.name}` : 'Setup required'}
                  </Button>
                )}
              </CardFooter>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

export default function BillingPage() {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-6">
          <SkeletonCard lines={2} />
          <div className="grid gap-6 md:grid-cols-3">
            <SkeletonCard lines={5} />
            <SkeletonCard lines={5} />
            <SkeletonCard lines={5} />
          </div>
        </div>
      }
    >
      <BillingPageContent />
    </React.Suspense>
  )
}
