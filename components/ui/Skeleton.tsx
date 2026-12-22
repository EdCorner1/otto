import * as React from 'react'
import { cn } from './cn'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-xl bg-border/65', className)}
      {...props}
    />
  )
}

export interface SkeletonTextProps {
  lines?: number
  className?: string
}

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <div className={cn('space-y-2.5', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn(
            'h-3.5 rounded-md',
            idx === lines - 1 && lines > 1 ? 'w-3/4' : 'w-full'
          )}
        />
      ))}
    </div>
  )
}

export interface SkeletonCardProps {
  hasAvatar?: boolean
  lines?: number
  className?: string
}

export function SkeletonCard({
  hasAvatar = false,
  lines = 3,
  className,
}: SkeletonCardProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-soft',
        className
      )}
    >
      <div className="flex items-center gap-3">
        {hasAvatar ? <Skeleton className="h-10 w-10 shrink-0 rounded-full" /> : null}
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/5 rounded-md" />
          <Skeleton className="h-3 w-1/4 rounded-md" />
        </div>
      </div>
      <SkeletonText lines={lines} className="mt-5" />
    </div>
  )
}
