'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  Clock3,
  Film,
  Hammer,
  Layers,
  MessageSquare,
  Play,
  Send,
  Sparkles,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react'
import HomeAuthCtas from './HomeAuthCtas'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '@/components/ui'

type Role = 'creator' | 'brand'
type Vote = 'up' | 'down' | null

type ShowcaseItem = {
  id: string
  creatorName: string
  handle: string
  niche: string
  format: string
  hook: string
  metric: string
  duration: string
  gradient: string
  accent: string
}

type RoadmapCard = {
  id: string
  status: 'Shipped this week' | 'Building now' | 'Under consideration'
  title: string
  body: string
  tag: string
  upvotes: number
  downvotes: number
}

const SHOWCASE_CARDS: ShowcaseItem[] = [
  {
    id: 'sc-1',
    creatorName: 'Maya Chen',
    handle: '@mayabuilds',
    niche: 'AI Tools',
    format: 'Product Demo',
    hook: '“I replaced 3 hours of meeting notes with this 1-click AI workflow.”',
    metric: '420K views',
    duration: '0:34',
    gradient: 'from-[#18181b] via-[#26262b] to-[#111113]',
    accent: 'bg-accent text-ink',
  },
  {
    id: 'sc-2',
    creatorName: 'Devon Brooks',
    handle: '@devonships',
    niche: 'DevTools',
    format: 'Launch Reel',
    hook: '“Deploying a full-stack app before my espresso finishes brewing.”',
    metric: '3.8x ROAS',
    duration: '0:28',
    gradient: 'from-[#172554] via-[#1e3a8a] to-[#0f172a]',
    accent: 'bg-sky-200 text-sky-950',
  },
  {
    id: 'sc-3',
    creatorName: 'Sora Patel',
    handle: '@soratech',
    niche: 'SaaS',
    format: 'UGC Ad',
    hook: '“Stop paying for 5 subscriptions when one workspace does all of it.”',
    metric: '4.4% CTR',
    duration: '0:41',
    gradient: 'from-[#14532d] via-[#166534] to-[#052e16]',
    accent: 'bg-emerald-200 text-emerald-950',
  },
  {
    id: 'sc-4',
    creatorName: 'Liam Novak',
    handle: '@liamapps',
    niche: 'Mobile Apps',
    format: 'Founder-Style Hook',
    hook: '“The focus timer app that actually got me off doomscrolling.”',
    metric: '610K views',
    duration: '0:24',
    gradient: 'from-[#3b0764] via-[#581c87] to-[#1e1b4b]',
    accent: 'bg-fuchsia-200 text-fuchsia-950',
  },
  {
    id: 'sc-5',
    creatorName: 'Nadia Okafor',
    handle: '@nadiacreates',
    niche: 'Fintech',
    format: 'Explainer',
    hook: '“How I split freelance taxes automatically the second an invoice clears.”',
    metric: '2.9x CVR',
    duration: '0:38',
    gradient: 'from-[#451a03] via-[#78350f] to-[#1c1917]',
    accent: 'bg-amber-200 text-amber-950',
  },
  {
    id: 'sc-6',
    creatorName: 'Theo Alvarez',
    handle: '@theoreviews',
    niche: 'Productivity',
    format: 'Walkthrough',
    hook: '“3 hidden shortcuts in this calendar app that save 4 hours a week.”',
    metric: '310K views',
    duration: '0:45',
    gradient: 'from-[#1f2937] via-[#374151] to-[#111827]',
    accent: 'bg-accent text-ink',
  },
]

const HERO_COPY: Record<
  Role,
  {
    badge: string
    headline: string
    subheadline: string
    primaryCtaLabel: string
    primaryCtaHref: string
    secondaryCtaLabel: string
    secondaryCtaHref: string
    waitlistButton: string
  }
> = {
  creator: {
    badge: 'Built for tech, AI & app UGC creators',
    headline: 'Get paid to make tech content for your favourite brands',
    subheadline:
      'Launch a clean public portfolio, apply to vetted SaaS & AI briefs, and manage deals in one place — zero agency middlemen.',
    primaryCtaLabel: 'Start as a Creator — Free',
    primaryCtaHref: '/signup?role=creator',
    secondaryCtaLabel: 'Hire creators instead',
    secondaryCtaHref: '/signup?role=brand',
    waitlistButton: 'Join waitlist',
  },
  brand: {
    badge: 'Built for SaaS, AI & consumer app teams',
    headline: 'Human tech UGC that converts like a friend’s recommendation',
    subheadline:
      'Post a brief in 2 minutes, browse vetted tech-native creators with real video portfolios, and run deliverables & approvals in one workspace.',
    primaryCtaLabel: 'Start hiring creators',
    primaryCtaHref: '/signup?role=brand',
    secondaryCtaLabel: 'Join as a creator',
    secondaryCtaHref: '/signup?role=creator',
    waitlistButton: 'Join waitlist',
  },
}

const ROADMAP_CARDS: RoadmapCard[] = [
  {
    id: 'campaign-hub',
    status: 'Shipped this week',
    tag: 'Workflow',
    title: 'Keep briefs, deliverables, and feedback in one deal room',
    body: 'Less chasing across DMs and spreadsheets, and a clearer view of what needs approval next.',
    upvotes: 28,
    downvotes: 1,
  },
  {
    id: 'public-sites',
    status: 'Building now',
    tag: 'Creator sites',
    title: 'Public creator portfolio pages you can share anywhere',
    body: 'A fast, hosted portfolio link with embedded vertical reels, rate cards, and direct brand inquiries.',
    upvotes: 42,
    downvotes: 3,
  },
  {
    id: 'fast-payouts',
    status: 'Building now',
    tag: 'Creator ops',
    title: 'Instant milestone payouts on approved deliverables',
    body: 'Long Net-45 payout windows kill momentum. Faster payouts build trust for every repeat campaign.',
    upvotes: 46,
    downvotes: 2,
  },
  {
    id: 'post-scheduling',
    status: 'Under consideration',
    tag: 'Scheduling',
    title: 'Built-in post scheduling & usage-rights tracking',
    body: 'Track whitelisting windows, organic posting dates, and ad-ready exports without switching tools.',
    upvotes: 39,
    downvotes: 3,
  },
  {
    id: 'ai-coach',
    status: 'Under consideration',
    tag: 'Content tools',
    title: 'Hook & script feedback tailored to tech audiences',
    body: 'Light-touch creative guidance on opening hooks and pacing while keeping your authentic voice intact.',
    upvotes: 33,
    downvotes: 5,
  },
  {
    id: 'custom-domains',
    status: 'Under consideration',
    tag: 'Pro',
    title: 'Connect your own custom domain to your Otto portfolio',
    body: 'A hosted otto link is a great start. A custom domain makes your creator business feel unmistakably yours.',
    upvotes: 24,
    downvotes: 2,
  },
]

const PRICING_TIERS = [
  {
    name: 'Creators',
    price: '$0',
    cadence: '/month',
    description: 'Everything you need to showcase your tech UGC work and land paid deals.',
    badge: 'Always free',
    highlighted: false,
    ctaLabel: 'Join free as Creator',
    ctaHref: '/signup?role=creator',
    features: [
      'Hosted public portfolio page & handle',
      'Upload vertical video reels & rate cards',
      'Apply to active SaaS, AI & app briefs',
      'Direct messaging & deal room',
      'Receive inbound brand inquiries',
    ],
  },
  {
    name: 'Brand Starter',
    price: '$149',
    cadence: '/month',
    description: 'For early-stage startups and indie apps scaling consistent UGC creative.',
    badge: 'Most popular',
    highlighted: true,
    ctaLabel: 'Start Brand Starter',
    ctaHref: '/signup?role=brand',
    features: [
      'Up to 3 active creator briefs at once',
      'Browse & filter vetted tech UGC creators',
      'Direct creator invites & deal room',
      'Structured deliverable review & approvals',
      'Email notifications on new applications',
    ],
  },
  {
    name: 'Brand Growth',
    price: '$349',
    cadence: '/month',
    description: 'For growth teams running high-velocity paid social & organic creator programs.',
    badge: 'Scale',
    highlighted: false,
    ctaLabel: 'Start Brand Growth',
    ctaHref: '/signup?role=brand',
    features: [
      'Unlimited active briefs & campaigns',
      'Priority creator matching & shortlist support',
      'Multi-deliverable retainer workflows',
      'Multiple team seats & shared workspace',
      'Dedicated onboarding & creative strategy call',
    ],
  },
] as const

function statusBadgeConfig(status: RoadmapCard['status']) {
  if (status === 'Shipped this week') {
    return { variant: 'accent' as const, icon: BadgeCheck }
  }
  if (status === 'Building now') {
    return { variant: 'warning' as const, icon: Hammer }
  }
  return { variant: 'default' as const, icon: Clock3 }
}

export default function HomeWaitlistLanding() {
  const [role, setRole] = useState<Role>('creator')
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [votes, setVotes] = useState<Record<string, Vote>>({})
  const [serverCounts, setServerCounts] = useState<Record<string, { up: number; down: number }>>({})

  const [idea, setIdea] = useState('')
  const [ideaSubmitted, setIdeaSubmitted] = useState(false)
  const [ideaSubmitting, setIdeaSubmitting] = useState(false)
  const [ideaError, setIdeaError] = useState<string | null>(null)

  const hero = useMemo(() => HERO_COPY[role], [role])

  useEffect(() => {
    let active = true
    fetch('/api/feedback/roadmap-reactions?page=home-roadmap')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.counts && typeof data.counts === 'object') {
          setServerCounts(data.counts)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  async function handleWaitlistSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!email.trim()) return

    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data?.error || 'Something went wrong. Try again.')
        return
      }

      const submittedEmail = email.trim().toLowerCase()
      setSubmitted(true)
      setEmail('')

      try {
        window.localStorage.setItem('otto_waitlist_email', submittedEmail)
        window.localStorage.setItem('otto_waitlist_role', role)
      } catch {}

      if (data?.redirectUrl) {
        const nextUrl = new URL(data.redirectUrl, window.location.origin)
        nextUrl.searchParams.set('email', submittedEmail)
        window.location.href = nextUrl.toString()
      }
    } catch {
      setError('Something went wrong. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleVote(cardId: string, value: 'up' | 'down') {
    const currentVote = votes[cardId] ?? null
    const nextVote: Vote = currentVote === value ? null : value

    setVotes((prev) => ({
      ...prev,
      [cardId]: nextVote,
    }))

    void fetch('/api/feedback/roadmap-reactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cardId,
        vote: nextVote ?? 'none',
        role,
        page: 'home-roadmap',
        email:
          typeof window !== 'undefined'
            ? window.localStorage.getItem('otto_waitlist_email') || null
            : null,
      }),
    }).catch(() => {})
  }

  function getVoteCount(card: RoadmapCard, kind: 'up' | 'down') {
    const currentVote = votes[card.id] ?? null
    const extra = serverCounts[card.id]?.[kind] ?? 0
    const base = (kind === 'up' ? card.upvotes : card.downvotes) + extra
    return currentVote === kind ? base + 1 : base
  }

  async function handleIdeaSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmed = idea.trim()
    if (!trimmed || ideaSubmitting) return

    setIdeaSubmitting(true)
    setIdeaError(null)

    try {
      const response = await fetch('/api/feedback/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: trimmed,
          role,
          email:
            typeof window !== 'undefined'
              ? window.localStorage.getItem('otto_waitlist_email') || null
              : null,
          page: 'home-roadmap',
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        setIdeaError(data?.error || 'Could not save your idea. Try again.')
        return
      }

      setIdeaSubmitted(true)
      setIdea('')
    } catch {
      setIdeaError('Could not save your idea. Try again.')
    } finally {
      setIdeaSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen bg-canvas text-ink"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Cpath d='M 40 0 L 0 0 0 40' fill='none' stroke='%23e7e5e0' stroke-width='0.75'/%3E%3C/svg%3E")`,
      }}
    >
      {/* Floating Header */}
      <header className="fixed top-4 left-4 right-4 z-50 md:left-8 md:right-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-border bg-surface/90 px-4 py-3 shadow-card backdrop-blur-md md:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="font-display text-lg font-extrabold tracking-tight text-ink">
              Otto
            </span>
            <span className="h-2 w-2 rounded-full bg-accent" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted">
            <a href="#showcase" className="hover:text-ink transition-colors">
              Showcase
            </a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">
              How it works
            </a>
            <a href="#pricing" className="hover:text-ink transition-colors">
              Pricing
            </a>
            <a href="#roadmap" className="hover:text-ink transition-colors">
              Roadmap
            </a>
          </nav>

          <HomeAuthCtas />
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-5 pt-32 pb-16 sm:px-8 md:pt-40 md:pb-24">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
              <div className="flex -space-x-2">
                {['MC', 'DB', 'SP', 'LN', 'NO'].map((initials) => (
                  <Avatar
                    key={initials}
                    name={initials}
                    size="sm"
                    className="ring-2 ring-canvas"
                  />
                ))}
              </div>
              <Badge variant="default" dot>
                250+ tech creators &amp; brands already joined
              </Badge>
            </div>

            {/* Role Switcher */}
            <div className="mb-8 flex justify-center">
              <fieldset className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface p-1.5 shadow-soft">
                <legend className="sr-only">Choose your role</legend>
                <button
                  type="button"
                  onClick={() => setRole('creator')}
                  aria-pressed={role === 'creator'}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition-all ${
                    role === 'creator'
                      ? 'bg-accent text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  I&apos;m a creator
                </button>
                <button
                  type="button"
                  onClick={() => setRole('brand')}
                  aria-pressed={role === 'brand'}
                  className={`rounded-full px-5 py-2 text-sm font-semibold transition-all ${
                    role === 'brand'
                      ? 'bg-accent text-ink shadow-sm'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  I&apos;m a brand
                </button>
              </fieldset>
            </div>

            <div className="mb-4 flex justify-center">
              <Badge variant="accent" size="md">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {hero.badge}
              </Badge>
            </div>

            <h1 className="mx-auto max-w-4xl font-display text-4xl font-bold tracking-tight text-ink sm:text-6xl md:text-[4.25rem] md:leading-[1.02] text-balance">
              {hero.headline}
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              {hero.subheadline}
            </p>

            {/* Primary Signup CTAs */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href={hero.primaryCtaHref} className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  {hero.primaryCtaLabel}
                </Button>
              </Link>
              <Link href={hero.secondaryCtaHref} className="w-full sm:w-auto">
                <Button variant="outline" size="lg" fullWidth>
                  {hero.secondaryCtaLabel}
                </Button>
              </Link>
            </div>

            {/* Early Access Waitlist Bar */}
            <div className="mx-auto mt-10 max-w-xl">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-widest text-muted">
                Or get launch updates &amp; early invites
              </p>
              <form
                id="waitlist-form"
                onSubmit={handleWaitlistSubmit}
                className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-2 shadow-soft sm:flex-row sm:items-center"
              >
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  aria-label="Email address"
                  placeholder={
                    role === 'brand' ? 'Enter your work email' : 'Enter your creator email'
                  }
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border-transparent bg-canvas focus:border-ink"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  loading={submitting}
                  className="shrink-0"
                >
                  {submitted ? 'You’re in' : hero.waitlistButton}
                </Button>
              </form>
              {error && <p className="mt-2.5 text-xs font-medium text-red-600">{error}</p>}
              {submitted && !error && (
                <p className="mt-2.5 text-xs font-medium text-emerald-700">
                  Nice — you’re on the list. Redirecting to quick setup…
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Tech-UGC Showcase Section */}
        <section id="showcase" className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="outline" className="mb-2.5">
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
                Tech-UGC Showcase
              </Badge>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-4xl">
                {role === 'creator'
                  ? 'Portfolios built to close tech brands'
                  : 'Vetted creators who actually understand software'}
              </h2>
            </div>
            <Link
              href={role === 'creator' ? '/signup?role=creator' : '/signup?role=brand'}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:opacity-75 transition-opacity"
            >
              {role === 'creator' ? 'Build your portfolio' : 'Explore creators'}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SHOWCASE_CARDS.map((item) => (
              <Card
                key={item.id}
                padding="none"
                hoverable
                className="overflow-hidden flex flex-col"
              >
                {/* Vertical Reel Preview Mockup */}
                <div
                  className={`relative aspect-[16/10] bg-gradient-to-br ${item.gradient} p-5 flex flex-col justify-between text-white`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${item.accent}`}
                    >
                      {item.niche}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm">
                      <TrendingUp className="h-3 w-3 text-accent" aria-hidden="true" />
                      {item.metric}
                    </span>
                  </div>

                  <div className="my-auto py-3">
                    <p className="font-display text-base font-semibold leading-snug text-white/95 line-clamp-3">
                      {item.hook}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-xs text-white/75">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm">
                        <Play className="h-3 w-3 fill-current text-accent" aria-hidden="true" />
                      </span>
                      {item.format}
                    </span>
                    <span className="font-mono text-[11px] text-white/70">{item.duration}</span>
                  </div>
                </div>

                {/* Creator Meta */}
                <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-surface">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={item.creatorName} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{item.creatorName}</p>
                      <p className="truncate text-xs text-muted">{item.handle}</p>
                    </div>
                  </div>
                  <Badge variant="default" size="sm">
                    Verified
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* How It Works / Value Props */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="mx-auto max-w-3xl text-center mb-10">
            <Badge variant="accent" className="mb-3">
              {role === 'creator' ? '3 ways to earn on Otto' : 'Built for modern growth teams'}
            </Badge>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {role === 'creator'
                ? 'Skip the cold DMs. Focus on filming great content.'
                : 'Go from brief to ad-ready tech UGC in days, not weeks.'}
            </h2>
            <p className="mt-3 text-base text-muted">
              {role === 'creator'
                ? 'Simple earning models and a clean workflow built specifically for tech, AI, and app creators.'
                : 'No agencies, no bloated retainers, and no creators who cannot explain your product.'}
            </p>
          </div>

          {role === 'creator' ? (
            <div className="grid gap-5 md:grid-cols-3">
              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-ink">
                  <Play className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>Pay per video</CardTitle>
                <CardDescription className="mt-2">
                  Set clear per-video rates on your portfolio and get hired for product demos,
                  launch reels, and paid social hooks.
                </CardDescription>
              </Card>

              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-800">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>Monthly retainers</CardTitle>
                <CardDescription className="mt-2">
                  Lock in recurring monthly volume with fast-growing AI and SaaS brands that need
                  fresh creative every week.
                </CardDescription>
              </Card>

              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>Base + performance upside</CardTitle>
                <CardDescription className="mt-2">
                  Pair a guaranteed base fee with view or conversion bonuses when your organic or
                  paid videos take off.
                </CardDescription>
              </Card>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-3">
              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-ink">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>Post a brief in 2 minutes</CardTitle>
                <CardDescription className="mt-2">
                  Share your product, target audience, deliverables, and budget. Receive tailored
                  pitches from tech-native creators fast.
                </CardDescription>
              </Card>

              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-800">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>Review real video portfolios</CardTitle>
                <CardDescription className="mt-2">
                  Watch vertical demos, check niches and turnaround speed, and shortlist creators
                  who match your brand voice.
                </CardDescription>
              </Card>

              <Card hoverable>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                  <BadgeCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle>One clean deal room</CardTitle>
                <CardDescription className="mt-2">
                  Keep messaging, draft uploads, revision notes, and final approvals organized per
                  creator instead of buried in email threads.
                </CardDescription>
              </Card>
            </div>
          )}
        </section>

        {/* Pricing Preview Section */}
        <section id="pricing" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="mx-auto max-w-3xl text-center mb-10">
            <Badge variant="outline" className="mb-3">
              Simple, transparent pricing
            </Badge>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Free for creators. Predictable plans for brands.
            </h2>
            <p className="mt-3 text-base text-muted">
              Start today with zero setup fees. Upgrade your brand workspace as your creator
              program grows.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <Card
                key={tier.name}
                padding="lg"
                className={
                  tier.highlighted
                    ? 'border-ink ring-2 ring-accent/70 shadow-elevated flex flex-col'
                    : 'flex flex-col'
                }
              >
                <CardHeader
                  action={
                    <Badge variant={tier.highlighted ? 'accent' : 'default'} size="sm">
                      {tier.badge}
                    </Badge>
                  }
                >
                  <CardTitle className="text-xl">{tier.name}</CardTitle>
                  <CardDescription>{tier.description}</CardDescription>
                </CardHeader>

                <CardContent className="flex-1">
                  <div className="mb-6 flex items-baseline gap-1">
                    <span className="font-display text-4xl font-bold tracking-tight text-ink">
                      {tier.price}
                    </span>
                    <span className="text-sm text-muted">{tier.cadence}</span>
                  </div>

                  <ul className="space-y-2.5 text-sm text-ink">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-ink">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>

                <CardFooter className="border-t-0 pt-2">
                  <Link href={tier.ctaHref} className="w-full">
                    <Button
                      variant={tier.highlighted ? 'primary' : 'outline'}
                      size="lg"
                      fullWidth
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      {tier.ctaLabel}
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>

        {/* Roadmap Voting + Feedback Form */}
        <section id="roadmap" className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="outline" className="mb-2.5">
                Public roadmap
              </Badge>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Help shape what we build next
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
                Upvote the features that matter most to your workflow, or drop a request below.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {ROADMAP_CARDS.map((card) => {
              const status = statusBadgeConfig(card.status)
              const StatusIcon = status.icon
              const currentVote = votes[card.id] ?? null

              return (
                <Card key={card.id} hoverable className="flex flex-col justify-between">
                  <div>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={status.variant} size="sm">
                        <StatusIcon className="h-3 w-3" aria-hidden="true" />
                        {card.status}
                      </Badge>
                      <Badge variant="outline" size="sm">
                        {card.tag}
                      </Badge>
                    </div>
                    <CardTitle className="text-base">{card.title}</CardTitle>
                    <CardDescription className="mt-2 text-sm">{card.body}</CardDescription>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-border/70 pt-3.5">
                    <button
                      type="button"
                      onClick={() => handleVote(card.id, 'up')}
                      aria-pressed={currentVote === 'up'}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        currentVote === 'up'
                          ? 'border-ink bg-accent text-ink'
                          : 'border-border bg-canvas text-muted hover:border-ink/30 hover:text-ink'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                      {getVoteCount(card, 'up')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVote(card.id, 'down')}
                      aria-pressed={currentVote === 'down'}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        currentVote === 'down'
                          ? 'border-ink bg-ink text-canvas'
                          : 'border-border bg-canvas text-muted hover:border-ink/30 hover:text-ink'
                      }`}
                    >
                      <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                      {getVoteCount(card, 'down')}
                    </button>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* What do you want to see? Feedback Form */}
          <Card padding="lg" className="mt-8">
            <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:items-center">
              <div>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-ink">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-2xl font-bold tracking-tight text-ink">
                  What do you want to see next?
                </h3>
                <p className="mt-2 text-sm text-muted">
                  Missing a workflow, integration, or creator tool? Tell us directly — we read every
                  submission.
                </p>
              </div>

              <form onSubmit={handleIdeaSubmit} className="space-y-3">
                <Textarea
                  aria-label="Feature request or feedback"
                  placeholder="e.g. Automatic usage-rights reminders, Stripe invoice exports, or Notion brief sync..."
                  value={idea}
                  onChange={(e) => {
                    setIdea(e.target.value)
                    if (ideaSubmitted) setIdeaSubmitted(false)
                  }}
                  maxLength={1000}
                  className="min-h-[96px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs">
                    {ideaError ? (
                      <span className="font-medium text-red-600">{ideaError}</span>
                    ) : ideaSubmitted ? (
                      <span className="font-medium text-emerald-700">
                        Thanks — your idea is saved on our roadmap list.
                      </span>
                    ) : (
                      <span className="text-muted">Submitted as {role}</span>
                    )}
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="md"
                    loading={ideaSubmitting}
                    disabled={idea.trim().length < 6}
                    rightIcon={<Send className="h-3.5 w-3.5" />}
                  >
                    Send idea
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-6xl px-5 pt-4 pb-20 sm:px-8">
          <div className="rounded-3xl border border-accent bg-accent px-6 py-12 text-center shadow-accent sm:px-12">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/70">
              Ready when you are
            </p>
            <h2 className="mx-auto mt-3 max-w-3xl font-display text-3xl font-bold tracking-tight text-ink sm:text-5xl">
              {role === 'creator'
                ? 'Turn your tech content into recurring brand deals.'
                : 'Launch your next tech UGC campaign this week.'}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-ink/80 sm:text-base">
              {role === 'creator'
                ? 'Create your free creator account in under two minutes and publish your portfolio.'
                : 'Create your brand workspace, post a brief, and start reviewing creator reels today.'}
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/signup?role=creator">
                <Button
                  variant="secondary"
                  size="lg"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Join as Creator
                </Button>
              </Link>
              <Link href="/signup?role=brand">
                <Button variant="outline" size="lg" className="bg-surface/90 border-ink/20">
                  Hire as Brand
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:px-8">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-extrabold text-ink">Otto</span>
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span className="text-xs text-muted">Tech &amp; AI UGC Marketplace</span>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium">
            <Link href="/signup?role=creator" className="hover:text-ink transition-colors">
              For Creators
            </Link>
            <Link href="/signup?role=brand" className="hover:text-ink transition-colors">
              For Brands
            </Link>
            <Link href="/login" className="hover:text-ink transition-colors">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
