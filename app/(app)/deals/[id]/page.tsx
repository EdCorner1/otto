'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Send,
  Upload,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FieldError,
  Input,
  Label,
  SkeletonCard,
  Textarea,
} from '@/components/ui'

type DealDetail = {
  id: string
  status: string
  value: number | null
  submitted_url: string | null
  submitted_notes: string | null
  created_at: string
  jobs: { id: string; title: string; description: string } | null
  brands: { id: string; company_name: string } | null
  creators: { id: string; display_name: string; handle?: string | null } | null
}

type DeliverableItem = {
  id: string
  title: string
  drive_link: string
  notes: string | null
  status: 'submitted' | 'approved' | 'revision_requested'
  submitted_at: string
}

const PIPELINE = [
  'offered',
  'accepted',
  'in_progress',
  'submitted',
  'reviewed',
  'paid',
  'complete',
]

export default function DealDetailPage() {
  const params = useParams<{ id: string }>()
  const dealId = params?.id || ''

  const [role, setRole] = React.useState<'brand' | 'creator'>('creator')
  const [deal, setDeal] = React.useState<DealDetail | null>(null)
  const [deliverables, setDeliverables] = React.useState<DeliverableItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const [delivTitle, setDelivTitle] = React.useState('')
  const [delivLink, setDelivLink] = React.useState('')
  const [delivNotes, setDelivNotes] = React.useState('')

  const loadAll = React.useCallback(async () => {
    if (!dealId) return
    try {
      const [dealRes, delivRes] = await Promise.all([
        fetch(`/api/deals/${encodeURIComponent(dealId)}`, { cache: 'no-store' }),
        fetch(`/api/deliverables?deal_id=${encodeURIComponent(dealId)}`, { cache: 'no-store' }),
      ])
      const dealJson = await dealRes.json().catch(() => ({}))
      if (!dealRes.ok) throw new Error(dealJson?.error || 'Could not load deal.')

      setRole(dealJson.role === 'brand' ? 'brand' : 'creator')
      setDeal(dealJson.deal || null)

      if (delivRes.ok) {
        const delivJson = await delivRes.json().catch(() => ({}))
        setDeliverables(Array.isArray(delivJson?.deliverables) ? delivJson.deliverables : [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load deal.')
    } finally {
      setLoading(false)
    }
  }, [dealId])

  React.useEffect(() => {
    loadAll()
  }, [loadAll])

  const runDealAction = async (payload: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/deals/${encodeURIComponent(dealId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Action failed.')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusy(false)
    }
  }

  const submitDeliverable = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!delivLink.trim()) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/deliverables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deal_id: dealId,
          title: delivTitle.trim() || 'Video deliverable',
          drive_link: delivLink.trim(),
          notes: delivNotes.trim() || null,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Could not submit deliverable.')
      setDelivTitle('')
      setDelivLink('')
      setDelivNotes('')
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit deliverable.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard lines={3} />
        <SkeletonCard lines={4} />
      </div>
    )
  }

  if (!deal) {
    return (
      <Card>
        <EmptyState
          title="Deal not found"
          description={error || 'This deal does not exist or you do not have access.'}
          action={
            <Link href="/deals">
              <Button variant="outline">Back to deals</Button>
            </Link>
          }
        />
      </Card>
    )
  }

  const currentStepIdx = PIPELINE.indexOf(deal.status)

  return (
    <div className="space-y-6">
      <Link
        href="/deals"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to deals
      </Link>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent" size="sm">
              {deal.status.replace(/_/g, ' ')}
            </Badge>
            {deal.value ? (
              <Badge variant="outline" size="sm">
                ${deal.value.toLocaleString()}
              </Badge>
            ) : null}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {deal.jobs?.title || 'Direct collaboration'}
          </h1>
          <p className="text-sm text-muted">
            Brand: <span className="font-semibold text-ink">{deal.brands?.company_name || 'Brand'}</span>
            {' · '}
            Creator:{' '}
            <span className="font-semibold text-ink">
              {deal.creators?.display_name || 'Creator'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/messages/${deal.id}`}>
            <Button variant="outline" leftIcon={<MessageSquare className="h-4 w-4" />}>
              Open chat
            </Button>
          </Link>
          {role === 'brand' ? (
            <Link href={`/deals/${deal.id}/brand-review`}>
              <Button variant="secondary">Review deliverables</Button>
            </Link>
          ) : (
            <Link href={`/deals/${deal.id}/review`}>
              <Button variant="secondary">Submission view</Button>
            </Link>
          )}
        </div>
      </div>

      {/* Stage Stepper */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            {PIPELINE.map((step, idx) => {
              const active = idx === currentStepIdx
              const done = currentStepIdx > idx
              return (
                <span
                  key={step}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    active
                      ? 'bg-ink text-canvas'
                      : done
                        ? 'bg-accent-soft text-ink'
                        : 'border border-border bg-canvas text-muted'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
                  {step.replace(/_/g, ' ')}
                </span>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {error ? <FieldError message={error} /> : null}

      {/* Role-Specific Actions */}
      {role === 'creator' && deal.status === 'offered' ? (
        <Card className="border-ink">
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">You have an offer!</h2>
              <p className="text-sm text-muted">
                Accept this offer to start production and unlock deliverable submissions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                loading={busy}
                onClick={() => runDealAction({ action: 'creator_offer_response', response: 'decline' })}
              >
                Decline
              </Button>
              <Button
                loading={busy}
                onClick={() => runDealAction({ action: 'creator_offer_response', response: 'accept' })}
              >
                Accept offer
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {role === 'brand' && ['submitted', 'reviewed', 'paid'].includes(deal.status) ? (
        <Card>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">Next milestone</h2>
              <p className="text-sm text-muted">
                {deal.status === 'submitted'
                  ? 'Review submitted deliverables and approve to proceed to payout.'
                  : deal.status === 'reviewed'
                    ? 'Deliverables approved! Mark payment as sent once settled.'
                    : 'Payment marked sent. Close out the deal when everything is wrapped.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {deal.status === 'submitted' ? (
                <Button loading={busy} onClick={() => runDealAction({ action: 'mark_reviewed' })}>
                  Approve submission
                </Button>
              ) : null}
              {deal.status === 'reviewed' ? (
                <Button loading={busy} onClick={() => runDealAction({ action: 'mark_paid' })}>
                  Mark as paid
                </Button>
              ) : null}
              {deal.status === 'paid' ? (
                <Button loading={busy} onClick={() => runDealAction({ action: 'mark_complete' })}>
                  Mark complete
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Deliverables Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Deliverables ({deliverables.length})</CardTitle>
            <CardDescription>Submitted video links and review statuses.</CardDescription>
          </CardHeader>
          <CardContent>
            {deliverables.length === 0 ? (
              <EmptyState
                compact
                icon={<Upload className="h-5 w-5" />}
                title="No deliverables yet"
                description={
                  role === 'creator'
                    ? 'Submit a Google Drive, Frame.io, or Dropbox link using the form.'
                    : 'Waiting for the creator to upload deliverables.'
                }
              />
            ) : (
              <div className="space-y-3">
                {deliverables.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border/80 bg-canvas p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm text-ink">{item.title}</p>
                      <Badge
                        variant={
                          item.status === 'approved'
                            ? 'success'
                            : item.status === 'revision_requested'
                              ? 'danger'
                              : 'warning'
                        }
                        size="sm"
                      >
                        {item.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    {item.notes ? <p className="text-xs text-muted">{item.notes}</p> : null}
                    <a
                      href={item.drive_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline underline-offset-4"
                    >
                      Open deliverable link
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {role === 'creator' ? (
          <Card>
            <CardHeader>
              <CardTitle>Submit deliverable</CardTitle>
              <CardDescription>
                Share a Drive, Dropbox, or Frame.io link for brand review.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={submitDeliverable} className="space-y-4">
                <div>
                  <Label htmlFor="delivTitle" required>
                    Deliverable title
                  </Label>
                  <Input
                    id="delivTitle"
                    value={delivTitle}
                    onChange={(e) => setDelivTitle(e.target.value)}
                    placeholder="e.g. Hook A — Final 9:16 Cut"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="delivLink" required>
                    File / folder URL
                  </Label>
                  <Input
                    id="delivLink"
                    type="url"
                    value={delivLink}
                    onChange={(e) => setDelivLink(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="delivNotes">Notes for the brand</Label>
                  <Textarea
                    id="delivNotes"
                    rows={3}
                    value={delivNotes}
                    onChange={(e) => setDelivNotes(e.target.value)}
                    placeholder="Any filming notes, raw file info, or caption suggestions..."
                  />
                </div>
                <Button type="submit" loading={busy} leftIcon={<Send className="h-4 w-4" />}>
                  Submit for review
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Brief summary</CardTitle>
              <CardDescription>Reference details for this deal.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="whitespace-pre-line text-sm text-ink/90">
                {deal.jobs?.description || 'Direct collaboration deal.'}
              </p>
              <Link href={`/deals/${deal.id}/brand-review`}>
                <Button variant="outline" size="sm">
                  Open full deliverable review →
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
