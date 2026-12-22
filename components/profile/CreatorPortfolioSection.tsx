'use client'

import { ChangeEvent, useMemo, useRef } from 'react'
import { Play, Upload, X } from 'lucide-react'
import { Button, Card, EmptyState, Input, Label, Select, Tabs } from '@/components/ui'
import {
  PORTFOLIO_CATEGORIES,
  buildYouTubeEmbedUrl,
  isDirectVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'
import {
  MAX_PORTFOLIO_ITEMS,
  MIN_PORTFOLIO_ITEMS,
  VIDEO_ACCEPT,
  derivePortfolioThumbnail,
  labelPlatform,
  type PortfolioDraft,
} from './types'

type CreatorPortfolioSectionProps = {
  portfolioItems: PortfolioDraft[]
  validPortfolioCount: number
  portfolioFilterTab: (typeof PORTFOLIO_CATEGORIES)[number]
  videoUploading: boolean
  videoUploadProgress: number
  saving: boolean
  onChangeFilterTab: (tab: (typeof PORTFOLIO_CATEGORIES)[number]) => void
  onUploadVideo: (event: ChangeEvent<HTMLInputElement>) => void
  onAddYouTubeLink: () => void
  onUpdateItem: (id: string, key: keyof PortfolioDraft, value: string) => void
  onRemoveItem: (id: string) => void
}

export function CreatorPortfolioSection({
  portfolioItems,
  validPortfolioCount,
  portfolioFilterTab,
  videoUploading,
  videoUploadProgress,
  saving,
  onChangeFilterTab,
  onUploadVideo,
  onAddYouTubeLink,
  onUpdateItem,
  onRemoveItem,
}: CreatorPortfolioSectionProps) {
  const videoInputRef = useRef<HTMLInputElement | null>(null)

  const categoryTabItems = useMemo(
    () =>
      PORTFOLIO_CATEGORIES.map((tab) => ({
        id: tab,
        label: tab,
        count:
          tab === 'All'
            ? portfolioItems.length
            : portfolioItems.filter((item) => normalizePortfolioCategory(item.category) === tab)
                .length,
      })),
    [portfolioItems]
  )

  const filteredItems = useMemo(() => {
    if (portfolioFilterTab === 'All') return portfolioItems
    return portfolioItems.filter(
      (item) => normalizePortfolioCategory(item.category) === portfolioFilterTab
    )
  }, [portfolioFilterTab, portfolioItems])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-ink">Portfolio videos</h2>
          <p className="mt-1 text-sm text-muted">
            Upload videos directly to Otto or add a YouTube link. Min {MIN_PORTFOLIO_ITEMS}, max{' '}
            {MAX_PORTFOLIO_ITEMS} items.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={videoInputRef}
            type="file"
            accept={VIDEO_ACCEPT}
            className="hidden"
            onChange={onUploadVideo}
            disabled={videoUploading || saving || portfolioItems.length >= MAX_PORTFOLIO_ITEMS}
          />
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={videoUploading}
            disabled={saving || portfolioItems.length >= MAX_PORTFOLIO_ITEMS}
            leftIcon={<Upload className="h-4 w-4" />}
            onClick={() => videoInputRef.current?.click()}
          >
            {videoUploading ? 'Uploading…' : 'Add video'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={portfolioItems.length >= MAX_PORTFOLIO_ITEMS || saving}
            onClick={onAddYouTubeLink}
          >
            Add YouTube link
          </Button>
        </div>
      </div>

      {videoUploading && (
        <div className="rounded-2xl border border-border bg-canvas p-4">
          <div className="mb-2 flex items-center justify-between text-sm font-medium text-ink">
            <span>Uploading video</span>
            <span>{videoUploadProgress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#ecece7]">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${videoUploadProgress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted">MP4, MOV, WebM, or M4V up to 100MB.</p>
        </div>
      )}

      {portfolioItems.length === 0 ? (
        <EmptyState
          compact
          icon={<Upload className="h-6 w-6 text-ink" />}
          title="No portfolio videos yet"
          description={`Upload at least ${MIN_PORTFOLIO_ITEMS} videos to continue. You can add up to ${MAX_PORTFOLIO_ITEMS}.`}
        />
      ) : (
        <>
          {validPortfolioCount < MIN_PORTFOLIO_ITEMS && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Add {MIN_PORTFOLIO_ITEMS - validPortfolioCount} more video
              {MIN_PORTFOLIO_ITEMS - validPortfolioCount === 1 ? '' : 's'} to reach the minimum
              portfolio quality bar.
            </div>
          )}

          <Tabs
            items={categoryTabItems}
            value={portfolioFilterTab}
            onChange={(id) => onChangeFilterTab(id as (typeof PORTFOLIO_CATEGORIES)[number])}
            size="sm"
          />

          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-canvas p-4 text-sm text-muted">
              No portfolio videos in this category yet. Switch tabs or tag a video below.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredItems.map((item, index) => {
                const thumbnail = derivePortfolioThumbnail(item)
                const youtubeEmbedUrl = buildYouTubeEmbedUrl(item.url)
                const directVideo = isDirectVideoUrl(item.url)

                return (
                  <Card key={item.id} padding="md">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                          Video {index + 1}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {labelPlatform(item.platform)}{' '}
                          {directVideo
                            ? '• uploaded to Otto'
                            : youtubeEmbedUrl
                              ? '• YouTube embed'
                              : '• external link'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        leftIcon={<X className="h-3.5 w-3.5" />}
                        onClick={() => onRemoveItem(item.id)}
                      >
                        Remove
                      </Button>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-[180px,1fr]">
                      <div className="aspect-[9/16] overflow-hidden rounded-2xl border border-border bg-ink">
                        {directVideo ? (
                          <video src={item.url} controls className="h-full w-full object-cover" />
                        ) : youtubeEmbedUrl ? (
                          <iframe
                            src={youtubeEmbedUrl}
                            title={item.caption || `YouTube video ${index + 1}`}
                            className="h-full w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumbnail}
                            alt={item.caption || 'Portfolio thumbnail'}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/75">
                            <Play className="h-6 w-6" />
                            <span className="text-xs uppercase tracking-[0.18em]">Preview</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div>
                          <Label>Video URL</Label>
                          <Input
                            value={item.url}
                            onChange={(event) => onUpdateItem(item.id, 'url', event.target.value)}
                            placeholder="https://youtube.com/..."
                            disabled={directVideo}
                          />
                          {directVideo && (
                            <p className="mt-1 text-xs text-muted">
                              Direct-uploaded videos use a managed Otto storage URL.
                            </p>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <Label>Platform</Label>
                            <Input value={labelPlatform(item.platform)} readOnly disabled />
                          </div>
                          <div>
                            <Label>Category</Label>
                            <Select
                              value={normalizePortfolioCategory(item.category)}
                              onChange={(event) =>
                                onUpdateItem(item.id, 'category', event.target.value)
                              }
                              options={PORTFOLIO_CATEGORIES.filter((t) => t !== 'All').map(
                                (category) => ({ value: category, label: category })
                              )}
                            />
                          </div>
                          <div>
                            <Label>Title</Label>
                            <Input
                              value={item.caption}
                              onChange={(event) =>
                                onUpdateItem(item.id, 'caption', event.target.value)
                              }
                              placeholder="AI app demo for a productivity tool"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
