import { NextRequest, NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { db, user as userTable } from '@/db'

export const runtime = 'nodejs'

const HEADLINE_STYLE =
  'font-family:system-ui,sans-serif;font-weight:700;letter-spacing:-0.03em;line-height:1.1;color:#18181b'
const BODY_STYLE = 'font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#18181b'

function emailShell(content: string) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#fafaf9;font-family:system-ui,sans-serif">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e7e5e0">
    <div style="padding:24px 32px;border-bottom:1px solid #f0f0ec">
      <p style="margin:0;font-size:22px;font-weight:800;letter-spacing:-0.04em;color:#18181b">otto<span style="display:inline-block;width:8px;height:8px;background:#ccff00;border-radius:50%;margin-left:3px;margin-bottom:2px;vertical-align:middle"></span></p>
    </div>
    <div style="padding:32px">${content}</div>
    <div style="padding:20px 32px;background:#fafaf9;border-top:1px solid #f0f0ec;text-align:center">
      <p style="margin:0;font-size:12px;color:#6b6b6b">© Otto — UGC Marketplace for Tech Brands & Creators</p>
    </div>
  </div></body></html>`
}

function ctaButton(text: string, href: string) {
  return `<div style="margin-top:24px"><a href="${href}" style="display:inline-block;padding:12px 24px;background:#ccff00;color:#18181b;font-weight:700;font-size:14px;border-radius:10px;text-decoration:none">${text} →</a></div>`
}

async function sendResendEmail(params: { to: string; subject: string; html: string }) {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    // Graceful no-op when RESEND_API_KEY is not configured
    return { skipped: true }
  }

  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'Otto <notifications@ottougc.com>'

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  })

  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    console.error('Resend API error:', res.status, detail)
  }

  return { skipped: false, ok: res.ok }
}

async function findUserEmail(userId: string | undefined | null): Promise<string | null> {
  if (!userId) return null
  const [row] = await db
    .select({ email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, userId))
    .limit(1)
  return row?.email || null
}

// POST /api/notify — internal-only body: { event: string, data: object }
export async function POST(req: NextRequest) {
  try {
    const internalSecret = process.env.OTTO_INTERNAL_NOTIFY_SECRET?.trim()
    const providedSecret = req.headers.get('x-otto-internal-secret') || ''

    if (!internalSecret || providedSecret !== internalSecret) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { event, data } = await req.json()
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || 'https://ottougc.com'

    switch (event) {
      case 'new_proposal': {
        const { dealId, brandId, jobTitle, creatorName } = data || {}
        const brandEmail = await findUserEmail(brandId)
        if (brandEmail) {
          const html = emailShell(`
            <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b">New Proposal</p>
            <h1 style="${HEADLINE_STYLE};font-size:26px;margin:0 0 16px">${creatorName || 'A creator'} wants to work with you</h1>
            <p style="${BODY_STYLE};margin:0 0 8px"><strong>${jobTitle || 'Campaign brief'}</strong></p>
            <p style="${BODY_STYLE};color:#6b6b6b;font-size:14px">You have a new proposal waiting. Review it and accept or pass.</p>
            ${ctaButton('Review Proposal', `${appUrl}/deals/${dealId}`)}
          `)
          await sendResendEmail({ to: brandEmail, subject: `New proposal for "${jobTitle || 'your brief'}"`, html })
        }
        break
      }

      case 'work_submitted': {
        const { dealId, brandId, jobTitle, creatorName } = data || {}
        const brandEmail = await findUserEmail(brandId)
        if (brandEmail) {
          const html = emailShell(`
            <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b">Work Submitted</p>
            <h1 style="${HEADLINE_STYLE};font-size:26px;margin:0 0 16px">${creatorName || 'Creator'} submitted their work</h1>
            <p style="${BODY_STYLE};margin:0 0 8px"><strong>${jobTitle || 'Campaign deal'}</strong></p>
            <p style="${BODY_STYLE};color:#6b6b6b;font-size:14px">Head over and review it — approve or request changes.</p>
            ${ctaButton('Review Work', `${appUrl}/deals/${dealId}/review`)}
          `)
          await sendResendEmail({ to: brandEmail, subject: `Work submitted for "${jobTitle || 'your deal'}" — review now`, html })
        }
        break
      }

      case 'deal_approved': {
        const { dealId, creatorId, jobTitle, brandName } = data || {}
        const creatorEmail = await findUserEmail(creatorId)
        if (creatorEmail) {
          const html = emailShell(`
            <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b">Deal Approved</p>
            <h1 style="${HEADLINE_STYLE};font-size:26px;margin:0 0 16px">${brandName || 'Brand'} approved your work</h1>
            <p style="${BODY_STYLE};margin:0 0 8px"><strong>${jobTitle || 'Campaign deal'}</strong></p>
            <p style="${BODY_STYLE};color:#6b6b6b;font-size:14px">Great work. Payment will be released shortly.</p>
            ${ctaButton('View Deal', `${appUrl}/deals/${dealId}`)}
          `)
          await sendResendEmail({ to: creatorEmail, subject: `Your work on "${jobTitle || 'your deal'}" was approved`, html })
        }
        break
      }

      case 'revision_requested': {
        const { dealId, creatorId, jobTitle, brandName, revisionNotes } = data || {}
        const creatorEmail = await findUserEmail(creatorId)
        if (creatorEmail) {
          const html = emailShell(`
            <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b">Revision Requested</p>
            <h1 style="${HEADLINE_STYLE};font-size:26px;margin:0 0 16px">Changes requested on "${jobTitle || 'your deal'}"</h1>
            <p style="${BODY_STYLE};margin:0 0 12px"><strong>From ${brandName || 'Brand'}:</strong></p>
            <div style="background:#fafaf9;border-left:3px solid #ccff00;padding:12px 16px;border-radius:0 8px 8px 0">
              <p style="${BODY_STYLE};margin:0;font-size:14px">${revisionNotes || 'Please review the notes on the deal page.'}</p>
            </div>
            ${ctaButton('View & Respond', `${appUrl}/deals/${dealId}`)}
          `)
          await sendResendEmail({ to: creatorEmail, subject: `Revision requested on "${jobTitle || 'your deal'}"`, html })
        }
        break
      }

      case 'new_message': {
        const { dealId, recipientEmail, senderName, preview, jobTitle } = data || {}
        if (!recipientEmail) break
        const safePreview = String(preview || '')
        const html = emailShell(`
          <p style="margin:0 0 8px;font-size:13px;color:#6b6b6b">New Message</p>
          <h1 style="${HEADLINE_STYLE};font-size:26px;margin:0 0 16px">${senderName || 'Someone'} sent you a message</h1>
          <p style="${BODY_STYLE};color:#6b6b6b;font-size:14px;margin:0 0 16px">"${safePreview.slice(0, 120)}${safePreview.length > 120 ? '…' : ''}"</p>
          ${ctaButton('View Message', `${appUrl}/messages/${dealId}`)}
        `)
        await sendResendEmail({
          to: recipientEmail,
          subject: `New message from ${senderName || 'Otto'} — ${jobTitle || 'Deal'}`,
          html,
        })
        break
      }

      default:
        return NextResponse.json({ error: 'Unknown event' }, { status: 400 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    console.error('/api/notify error:', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
