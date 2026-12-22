import { db, notifications } from '@/db'

export type NotificationType =
  | 'new_inquiry'
  | 'new_application'
  | 'application_accepted'
  | 'deal_update'
  | 'new_message'
  | 'payment_received'
  | 'review_requested'

export type NotificationPayload = {
  userId: string
  type: NotificationType
  content: string
  linkUrl?: string | null
}

export async function createNotification(payload: NotificationPayload): Promise<void> {
  try {
    if (!payload.userId || !payload.type || !payload.content?.trim()) return

    await db.insert(notifications).values({
      userId: payload.userId,
      type: payload.type,
      content: payload.content.trim().slice(0, 500),
      linkUrl: payload.linkUrl?.trim() || null,
      read: false,
    })
  } catch (error) {
    console.error('createNotification error:', error)
  }
}
