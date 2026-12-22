import * as React from 'react'
import { cn } from './cn'

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  secondaryAction?: React.ReactNode
  compact?: boolean
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface text-center',
        compact ? 'px-5 py-8' : 'px-6 py-12 sm:py-16',
        className
      )}
    >
      {icon ? (
        <div
          className={cn(
            'mb-4 inline-flex items-center justify-center rounded-2xl border border-border bg-canvas text-ink',
            compact ? 'h-11 w-11' : 'h-13 w-13 p-3'
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}

      <h3 className="font-display text-base font-semibold tracking-tight text-ink sm:text-lg">
        {title}
      </h3>

      {description ? (
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
          {description}
        </p>
      ) : null}

      {action || secondaryAction ? (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </div>
  )
}
