'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, ExternalLink, Search } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  SkeletonCard,
} from '@/components/ui'
import { useSession } from '@/lib/auth-client'

type CreatorItem = {
  id: string
  userId: string
  name: string
  handle: string
  avatarUrl: string | null
  headline: string | null
  bio: string | null
  availability: string | null
  skills: string[]
  socials: Array<{ platform: string; url: string }>
  nicheTags: string[]
  mainPlatform: string
}

const PLATFORM_FILTERS = ['All', 'TikTok', 'Instagram', 'YouTube']
const NICHE_FILTERS = [
  'All',
  'SaaS & AI',
  'Hardware & Gadgets',
  'Fintech',
  'Consumer Tech',
  'Travel & Lifestyle',
]
const AUDIENCE_FILTERS = ['All', 'B2B', 'B2C']

export default function CreatorsDiscoverPage() {
  const { data: sessionData } = useSession()
  const currentUserId = sessionData?.user?.id

  const [creators, setCreators] = useState<CreatorItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [platform, setPlatform] = useState('All')
  const [niche, setNiche] = useState('All')
  const [audience, setAudience] = useState('All')

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch('/api/creators?page_size=50', { credentials: 'include' })
        if (!res.ok) {
          if (!cancelled) {
            setCreators([])
            setLoading(false)
          }
          return
        }
        const data = (await res.json()) as { creators?: CreatorItem[] }
        if (!cancelled) {
          setCreators(data.creators || [])
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setCreators([])
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    return creators.filter((c) => {
      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        (c.headline || '').toLowerCase().includes(q) ||
        (c.bio || '').toLowerCase().includes(q) ||
        c.skills.some((s) => s.toLowerCase().includes(q)) ||
        c.nicheTags.some((t) => t.toLowerCase().includes(q))

      const platformMatch =
        platform === 'All' ||
        c.mainPlatform.toLowerCase() === platform.toLowerCase() ||
        c.socials.some((s) => s.platform.toLowerCase() === platform.toLowerCase())

      const nicheMap: Record<string, string[]> = {
        'SaaS & AI': ['saas', 'ai', 'productivity', 'software', 'no-code', 'automation'],
        'Hardware & Gadgets': ['hardware', 'gadget', 'electronics', 'smart home', 'wearable', 'audio'],
        Fintech: ['fintech', 'banking', 'crypto', 'payments', 'trading', 'budgeting'],
        'Consumer Tech': ['consumer', 'tech', 'apps', 'smartphone', 'laptop', 'gaming'],
        'Travel & Lifestyle': ['travel', 'lifestyle', 'fitness', 'health', 'wellness', 'outdoor'],
      }

      const nicheMatch =
        niche === 'All' ||
        (nicheMap[niche] || []).some(
          (keyword) =>
            c.skills.some((s) => s.toLowerCase().includes(keyword)) ||
            c.nicheTags.some((t) => t.toLowerCase().includes(keyword)) ||
            (c.headline || '').toLowerCase().includes(keyword) ||
            (c.bio || '').toLowerCase().includes(keyword)
        )

      const b2bKeywords = ['b2b', 'saas', 'fintech', 'enterprise', 'linkedin', 'professional']
      const isB2B =
        c.skills.some((s) => b2bKeywords.includes(s.toLowerCase())) ||
        c.nicheTags.some((t) => b2bKeywords.some((k) => t.toLowerCase().includes(k)))

      const audienceMatch =
        audience === 'All' ||
        (audience === 'B2B' && isB2B) ||
        (audience === 'B2C' && !isB2B)

      return matchesSearch && platformMatch && nicheMatch && audienceMatch
    })
  }, [creators, search, platform, niche, audience])

  const resetFilters = () => {
    setPlatform('All')
    setNiche('All')
    setAudience('All')
    setSearch('')
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-8">
        <p className="section-label">Directory</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Discover creators
        </h1>
        <p className="mt-2 text-sm text-muted">
          Vetted UGC creators — filtered by platform, niche, and audience.
        </p>
      </div>

      <Card padding="md" className="mb-6 space-y-4">
        <Input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, @handle, skill, or niche..."
          leftIcon={<Search className="h-4 w-4" />}
        />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 text-xs font-semibold text-muted">Platform</span>
            {PLATFORM_FILTERS.map((f) => (
              <Button
                key={f}
                variant={platform === f ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setPlatform(f)}
              >
                {f}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 text-xs font-semibold text-muted">Niche</span>
            {NICHE_FILTERS.map((f) => (
              <Button
                key={f}
                variant={niche === f ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setNiche(f)}
              >
                {f}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 shrink-0 text-xs font-semibold text-muted">Audience</span>
            {AUDIENCE_FILTERS.map((f) => (
              <Button
                key={f}
                variant={audience === f ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setAudience(f)}
              >
                {f}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonCard key={index} hasAvatar lines={2} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6 text-ink" />}
          title="No creators match your filters"
          description="Try clearing a filter or searching for a broader niche."
          action={
            <Button variant="primary" onClick={resetFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((creator) => {
            const isOwn = creator.userId === currentUserId
            const profileHref = creator.handle
              ? `/${creator.handle.replace(/^@+/, '').toLowerCase()}`
              : `/creators/${creator.id}`
            const tags = creator.nicheTags.length > 0 ? creator.nicheTags : creator.skills

            return (
              <Card key={creator.id} hoverable padding="md" className="flex gap-4">
                <Avatar src={creator.avatarUrl} name={creator.name} size="lg" />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={profileHref} className="hover:underline">
                        <h3 className="truncate font-display text-base font-semibold text-ink">
                          {creator.name}
                        </h3>
                      </Link>
                      {creator.handle ? (
                        <p className="truncate text-xs text-muted">@{creator.handle}</p>
                      ) : null}
                    </div>
                    {creator.availability === 'open' ? (
                      <Badge variant="success" size="sm" dot>
                        Available
                      </Badge>
                    ) : null}
                  </div>

                  {creator.headline ? (
                    <p className="mt-1.5 line-clamp-2 text-xs text-muted">{creator.headline}</p>
                  ) : null}

                  {tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="default" size="sm">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {isOwn ? (
                      <Link href="/profile/edit">
                        <Button
                          variant="outline"
                          size="sm"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                        >
                          Edit profile
                        </Button>
                      </Link>
                    ) : (
                      <Link href={profileHref}>
                        <Button
                          variant="outline"
                          size="sm"
                          rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                        >
                          View profile
                        </Button>
                      </Link>
                    )}

                    {creator.socials.slice(0, 2).map((social) => (
                      <a
                        key={`${social.platform}-${social.url}`}
                        href={social.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-medium capitalize text-muted transition hover:text-ink"
                      >
                        <span>{social.platform}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
