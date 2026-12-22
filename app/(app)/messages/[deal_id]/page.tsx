'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ExternalLink, Send } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  SkeletonCard,
} from '@/components/ui'

type ChatMessage = {
  id: string
  sender_id: string
  sender_name: string
  content: string
  created_at: string
}

type DealHeader = {
  id: string
  status: string
  jobs: { title: string } | null
  brands: { company_name: string } | null
  creators: { display_name: string } | null
}

function parseSystemMessage(content: string): { isSystem: boolean; text: string } {
  if (content.startsWith('[SYSTEM:')) {
    return {
      isSystem: true,
      text: content.replace(/^\[SYSTEM:[^\]]+\]\s*/, ''),
    }
  }
  return { isSystem: false, text: content }
}

export default function DealMessagesPage() {
  const params = useParams<{ deal_id: string }>()
  const dealId = params?.deal_id || ''

  const [deal, setDeal] = React.useState<DealHeader | null>(null)
  const [role, setRole] = React.useState<'brand' | 'creator'>('creator')
  const [currentUserId, setCurrentUserId] = React.useState<string>('')
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [loading, setLoading] = React.useState(true)
  const [draft, setDraft] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const bottomRef = React.useRef<HTMLDivElement>(null)

  const fetchMessages = React.useCallback(async () => {
    if (!dealId) return
    try {
      const res = await fetch(`/api/deals/${encodeURIComponent(dealId)}/messages`, {
        cache: 'no-store',
      })
      if (!res.ok) return
      const json = await res.json()
      if (json.currentUserId) setCurrentUserId(json.currentUserId)
      if (Array.isArray(json.messages)) {
        setMessages(json.messages)
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [dealId])

  // Initial load of deal metadata + messages
  React.useEffect(() => {
    if (!dealId) return
    let cancelled = false

    Promise.all([
      fetch(`/api/deals/${encodeURIComponent(dealId)}`, { cache: 'no-store' }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch(`/api/deals/${encodeURIComponent(dealId)}/messages`, { cache: 'no-store' }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([dealJson, msgJson]) => {
        if (cancelled) return
        if (dealJson?.deal) {
          setDeal(dealJson.deal)
          setRole(dealJson.role === 'brand' ? 'brand' : 'creator')
        }
        if (msgJson?.currentUserId) setCurrentUserId(msgJson.currentUserId)
        if (Array.isArray(msgJson?.messages)) setMessages(msgJson.messages)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [dealId])

  // Clean 5-second polling for new messages
  React.useEffect(() => {
    if (!dealId) return
    const timer = window.setInterval(fetchMessages, 5_000)
    return () => window.clearInterval(timer)
  }, [dealId, fetchMessages])

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    const content = draft.trim()
    if (!content || sending) return

    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/deals/${encodeURIComponent(dealId)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json?.error || 'Could not send message.')
      if (json.message) {
        setMessages((prev) => [...prev, json.message])
      }
      setDraft('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return <SkeletonCard lines={6} />
  }

  if (!deal) {
    return (
      <Card>
        <EmptyState
          title="Conversation not found"
          description="You may not have access to this deal thread."
          action={
            <Link href="/messages">
              <Button variant="outline">Back to messages</Button>
            </Link>
          }
        />
      </Card>
    )
  }

  const counterparty =
    role === 'brand'
      ? deal.creators?.display_name || 'Creator'
      : deal.brands?.company_name || 'Brand'

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/messages"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-ink hover:bg-canvas"
            aria-label="Back to messages"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold text-ink">{counterparty}</h1>
              <Badge variant="outline" size="sm">
                {deal.status.replace(/_/g, ' ')}
              </Badge>
            </div>
            <p className="text-xs text-muted">{deal.jobs?.title || 'Direct collaboration'}</p>
          </div>
        </div>

        <Link href={`/deals/${deal.id}`}>
          <Button variant="outline" size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
            View deal
          </Button>
        </Link>
      </div>

      <Card padding="none" className="flex h-[65vh] min-h-[420px] flex-col overflow-hidden">
        <CardContent className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <EmptyState
                compact
                title="Start the conversation"
                description="Share brief details, timelines, or creative questions right here."
              />
            </div>
          ) : (
            messages.map((msg) => {
              const parsed = parseSystemMessage(msg.content)
              if (parsed.isSystem) {
                return (
                  <div key={msg.id} className="flex justify-center py-1">
                    <span className="rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-muted">
                      {parsed.text}
                    </span>
                  </div>
                )
              }

              const mine = msg.sender_id === currentUserId
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-1 px-1 text-[11px] font-medium text-muted">
                    {mine ? 'You' : msg.sender_name} ·{' '}
                    {new Date(msg.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div
                    className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      mine
                        ? 'bg-ink text-canvas'
                        : 'border border-border bg-canvas text-ink'
                    }`}
                  >
                    {parsed.text}
                  </div>
                </div>
              )
            })
          )}
          <div ref={bottomRef} />
        </CardContent>

        <div className="border-t border-border bg-surface p-3 sm:p-4">
          {error ? <p className="mb-2 text-xs font-medium text-red-600">{error}</p> : null}
          <form onSubmit={sendMessage} className="flex items-center gap-2">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${counterparty}...`}
              disabled={sending}
            />
            <Button
              type="submit"
              loading={sending}
              disabled={!draft.trim()}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Send
            </Button>
          </form>
        </div>
      </Card>
    </div>
  )
}
