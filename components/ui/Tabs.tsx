'use client'

import * as React from 'react'
import { cn } from './cn'

export interface TabItem {
  id: string
  label: string
  count?: number
  icon?: React.ReactNode
  disabled?: boolean
}

export type TabsVariant = 'pill' | 'underline'
export type TabsSize = 'sm' | 'md'

export interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  variant?: TabsVariant
  size?: TabsSize
  fullWidth?: boolean
  className?: string
  'aria-label'?: string
}

export function Tabs({
  items,
  value,
  onChange,
  variant = 'pill',
  size = 'md',
  fullWidth = false,
  className,
  'aria-label': ariaLabel = 'Tabs',
}: TabsProps) {
  if (variant === 'underline') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'flex items-center gap-1 overflow-x-auto scrollbar-hide border-b border-border',
          className
        )}
      >
        {items.map((item) => {
          const active = item.id === value
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange(item.id)}
              className={cn(
                'relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 rounded-t-lg disabled:pointer-events-none disabled:opacity-45',
                size === 'sm' ? 'px-3 py-2.5 text-xs' : 'px-4 py-3 text-sm',
                fullWidth && 'flex-1',
                active
                  ? 'text-ink'
                  : 'text-muted hover:text-ink'
              )}
            >
              {item.icon ? (
                <span className="shrink-0 inline-flex items-center" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
              {typeof item.count === 'number' ? (
                <span
                  className={cn(
                    'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none',
                    active
                      ? 'bg-accent text-ink'
                      : 'bg-border/70 text-muted'
                  )}
                >
                  {item.count}
                </span>
              ) : null}
              {active ? (
                <span
                  className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-ink"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex max-w-full items-center gap-1 overflow-x-auto scrollbar-hide rounded-xl border border-border bg-surface p-1 shadow-soft',
        fullWidth && 'flex w-full',
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-sans font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20 disabled:pointer-events-none disabled:opacity-45',
              size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm',
              fullWidth && 'flex-1',
              active
                ? 'bg-ink text-canvas shadow-sm'
                : 'text-muted hover:bg-canvas hover:text-ink'
            )}
          >
            {item.icon ? (
              <span className="shrink-0 inline-flex items-center" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
            {typeof item.count === 'number' ? (
              <span
                className={cn(
                  'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none',
                  active
                    ? 'bg-accent text-ink'
                    : 'bg-canvas text-muted border border-border'
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
