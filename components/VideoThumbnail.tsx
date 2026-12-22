'use client'

import { useState } from 'react'
import MuxPlayer from '@mux/mux-player-react'
import { Badge, cn } from '@/components/ui'

interface VideoThumbnailProps {
  muxPlaybackId: string
  title: string
  subtitle?: string
  badge?: string
  aspectRatio?: '9/16' | '4/3' | '1/1'
  className?: string
  rounded?: string
}

export default function VideoThumbnail({
  muxPlaybackId,
  title,
  subtitle,
  badge,
  aspectRatio = '9/16',
  className = '',
  rounded = 'rounded-2xl',
}: VideoThumbnailProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className={cn('relative overflow-hidden bg-ink', rounded, className)}
      style={{ aspectRatio }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <MuxPlayer
        streamType="on-demand"
        playbackId={muxPlaybackId}
        autoPlay={hovered}
        muted
        loop
        className="h-full w-full object-cover"
      />

      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{ backgroundColor: hovered ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.22)' }}
      />

      {badge ? (
        <div className="pointer-events-none absolute left-3 top-3 z-10">
          <Badge variant="default" size="sm" className="bg-surface/95 backdrop-blur-sm">
            {badge}
          </Badge>
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3.5">
        <p className="line-clamp-1 text-sm font-semibold leading-tight text-white">{title}</p>
        {subtitle ? <p className="mt-0.5 text-xs text-white/75">{subtitle}</p> : null}
      </div>
    </div>
  )
}
