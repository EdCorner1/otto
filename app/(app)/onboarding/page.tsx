'use client'

import { ChangeEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button, Card, SkeletonCard } from '@/components/ui'
import {
  detectPortfolioPlatform,
  inferPortfolioCategory,
  isDirectVideoUrl,
  isRealPortfolioVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'
import {
  LEGACY_ONBOARDING_DRAFT_STORAGE_KEY,
  LEGACY_ONBOARDING_STORAGE_KEY,
  MAX_PORTFOLIO_ITEMS,
  MAX_VIDEO_SIZE,
  MIN_PORTFOLIO_ITEMS,
  TOTAL_STEPS,
  blankDraft,
  hasMinimumViablePortfolio,
  isValidEmail,
  mergeDraft,
  normalizeOnboardingError,
  type OnboardingDraft,
  type ProgressResponse,
  type Role,
} from '@/components/onboarding/types'
import {
  OnboardingHeader,
  OnboardingProgressBar,
  OnboardingSidebar,
} from '@/components/onboarding/OnboardingChrome'
import { StepWelcome } from '@/components/onboarding/StepWelcome'
import { StepBasicInfo } from '@/components/onboarding/StepBasicInfo'
import { StepAbout } from '@/components/onboarding/StepAbout'
import { StepPortfolio } from '@/components/onboarding/StepPortfolio'
import { StepReview } from '@/components/onboarding/StepReview'

function OnboardingPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const handleCheckSeqRef = useRef(0)

  const [booting, setBooting] = useState(true)
  const [userId, setUserId] = useState('')
  const [creatorId, setCreatorId] = useState<string | null>(null)
  const [step, setStep] = useState(1)
  const [draft, setDraft] = useState<OnboardingDraft>(blankDraft())
  const [loadingMessage, setLoadingMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [portfolioUploading, setPortfolioUploading] = useState(false)
  const [error, setError] = useState('')
  const [handleStatus, setHandleStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>(
    'idle'
  )

  const requestedRoleRaw = useMemo(
    () => (searchParams.get('role') || searchParams.get('type') || '').trim().toLowerCase(),
    [searchParams]
  )
  const hasExplicitRoleParam = Boolean(requestedRoleRaw)
  const requestedRole = useMemo<Role>(
    () => (requestedRoleRaw === 'brand' ? 'brand' : 'creator'),
    [requestedRoleRaw]
  )

  const role = draft.role
  const creatorProfileUrl = creatorId ? `/creators/${creatorId}` : ''
  const normalizedHandle = draft.handle.trim().replace(/^@+/, '').toLowerCase()
  const creatorHandle = normalizedHandle || 'your-handle'
  const publicCreatorPreviewPath = normalizedHandle ? `/${normalizedHandle}` : creatorProfileUrl

  const persistLocalDraft = useCallback(
    (nextDraft: OnboardingDraft, nextStep: number) => {
      if (typeof window === 'undefined') return
      const storageKey = `otto:onboarding:draft:${requestedRole}`
      const stepKey = `otto:onboarding:current-step:${requestedRole}`
      const ownerKey = `otto:onboarding:owner:${requestedRole}`

      window.localStorage.setItem(storageKey, JSON.stringify(nextDraft))
      window.localStorage.setItem(stepKey, String(nextStep))
      if (userId) {
        window.localStorage.setItem(ownerKey, userId)
      }
    },
    [requestedRole, userId]
  )

  const updateDraft = useCallback(
    (patch: Partial<OnboardingDraft>) => {
      setDraft((prev) => {
        const next = mergeDraft(prev, patch)
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(`otto:onboarding:draft:${requestedRole}`, JSON.stringify(next))
        }
        return next
      })
    },
    [requestedRole]
  )

  const saveStep = useCallback(
    async (targetStep: number, payload: Record<string, unknown> = {}) => {
      const response = await fetch(`/api/onboarding/step/${targetStep}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, ...payload }),
      })

      if (response.status === 401) {
        const redirectTo = encodeURIComponent(`/onboarding?role=${role}`)
        router.replace(`/login?redirectTo=${redirectTo}`)
        throw new Error('Your session expired. Please sign in again to continue onboarding.')
      }

      const result = (await response.json()) as ProgressResponse
      if (!response.ok || result.error) {
        throw new Error(result.error || 'Could not save onboarding progress.')
      }

      if (result.creatorId) setCreatorId(result.creatorId)
      return result
    },
    [role, router]
  )

  useEffect(() => {
    const boot = async () => {
      try {
        const response = await fetch('/api/onboarding/step/1', { cache: 'no-store' })

        if (response.status === 401) {
          const redirectTo = encodeURIComponent(`/onboarding?role=${requestedRole}`)
          router.replace(`/login?redirectTo=${redirectTo}`)
          return
        }

        const result = (await response.json()) as ProgressResponse
        if (!response.ok || result.error) {
          throw new Error(result.error || 'Could not load onboarding.')
        }

        if (result.onboardingComplete) {
          router.replace(result.redirectTo || '/dashboard')
          return
        }

        const resolvedUserId = result.userId || ''
        setUserId(resolvedUserId)

        let nextResult = result

        if (hasExplicitRoleParam && result.currentStep === 1) {
          const seedResponse = await fetch('/api/onboarding/step/1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: requestedRole }),
          })

          const seeded = (await seedResponse.json()) as ProgressResponse
          if (seedResponse.ok && !seeded.error) {
            nextResult = seeded
          }
        }

        const storageKey = `otto:onboarding:draft:${requestedRole}`
        const stepKey = `otto:onboarding:current-step:${requestedRole}`
        const ownerKey = `otto:onboarding:owner:${requestedRole}`

        const scopedLocalOwner =
          typeof window !== 'undefined' ? window.localStorage.getItem(ownerKey) : null
        const canUseScopedDraft = !scopedLocalOwner || scopedLocalOwner === resolvedUserId

        const scopedLocalDraft =
          typeof window !== 'undefined' && canUseScopedDraft
            ? window.localStorage.getItem(storageKey)
            : null
        const scopedLocalStep =
          typeof window !== 'undefined' && canUseScopedDraft
            ? Number(window.localStorage.getItem(stepKey) || '1')
            : 1

        const legacyLocalDraft =
          typeof window !== 'undefined' && !hasExplicitRoleParam && !scopedLocalDraft
            ? window.localStorage.getItem(LEGACY_ONBOARDING_DRAFT_STORAGE_KEY)
            : null
        const legacyLocalStep =
          typeof window !== 'undefined' && !hasExplicitRoleParam && !scopedLocalDraft
            ? Number(window.localStorage.getItem(LEGACY_ONBOARDING_STORAGE_KEY) || '1')
            : 1

        const localDraft = canUseScopedDraft
          ? scopedLocalDraft || legacyLocalDraft
          : legacyLocalDraft
        const localStep = canUseScopedDraft
          ? scopedLocalDraft
            ? scopedLocalStep
            : legacyLocalStep
          : legacyLocalStep
        const parsedLocalDraft = localDraft
          ? (JSON.parse(localDraft) as Partial<OnboardingDraft>)
          : null

        const serverDraft = mergeDraft(blankDraft(), nextResult.profile)
        const localDraftWithRequestedRole = mergeDraft(blankDraft(), {
          ...(parsedLocalDraft || {}),
          role: parsedLocalDraft?.role || requestedRole,
        })

        const serverStep = nextResult.nextStep || 1
        const localResumeStep = localStep || 1
        const shouldPreferServerDraft = serverStep > localResumeStep

        const merged = shouldPreferServerDraft
          ? serverDraft
          : mergeDraft(serverDraft, localDraftWithRequestedRole)
        const resumedStep = Math.min(TOTAL_STEPS, Math.max(serverStep, localResumeStep))

        setDraft(merged)
        setCreatorId(nextResult.creatorId)
        setStep(resumedStep)
        persistLocalDraft(merged, resumedStep)
      } catch (err) {
        setError(
          normalizeOnboardingError(
            err instanceof Error ? err.message : '',
            'Could not load onboarding.'
          )
        )
      } finally {
        setBooting(false)
      }
    }

    void boot()
  }, [hasExplicitRoleParam, persistLocalDraft, requestedRole, router])

  useEffect(() => {
    const requestSeq = ++handleCheckSeqRef.current

    if (role !== 'creator') {
      setHandleStatus('idle')
      return
    }

    const handle = normalizedHandle
    if (!handle) {
      setHandleStatus('idle')
      return
    }

    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(handle)) {
      setHandleStatus('taken')
      return
    }

    setHandleStatus('checking')
    let cancelled = false

    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/creators/handle/${encodeURIComponent(handle)}`, {
          cache: 'no-store',
        })

        if (cancelled || requestSeq !== handleCheckSeqRef.current) return

        if (response.status === 404) {
          setHandleStatus('available')
          return
        }

        if (response.status === 409) {
          setHandleStatus('taken')
          return
        }

        if (!response.ok) {
          setHandleStatus('idle')
          return
        }

        const payload = (await response.json()) as { userId?: string }
        setHandleStatus(payload?.userId && payload.userId === userId ? 'available' : 'taken')
      } catch {
        if (cancelled || requestSeq !== handleCheckSeqRef.current) return
        setHandleStatus('idle')
      }
    }, 350)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [normalizedHandle, role, userId])

  const creatorPreviewName = `${draft.firstName} ${draft.lastName}`.trim() || 'Your name'

  const viablePortfolioCount = useMemo(
    () => draft.portfolioItems.filter((item) => isRealPortfolioVideoUrl(item.url || '')).length,
    [draft.portfolioItems]
  )

  const canGoNext = useMemo(() => {
    if (step === 1) return Boolean(role)
    if (step === 2) {
      const basicIdentityValid = Boolean(
        draft.firstName.trim() && draft.lastName.trim() && isValidEmail(draft.email)
      )
      if (role === 'brand') return basicIdentityValid
      return Boolean(
        basicIdentityValid &&
          draft.handle.trim().replace(/^@+/, '') &&
          handleStatus === 'available'
      )
    }
    if (step === 3) {
      if (role === 'brand') {
        return Boolean(draft.companyName.trim() && draft.companyDescription.trim())
      }
      return Boolean(
        draft.bio.trim() && draft.nicheTags.length > 0 && draft.mainPlatform && draft.followerRange
      )
    }
    if (step === 4) {
      if (role === 'brand') return true
      return hasMinimumViablePortfolio(draft.portfolioItems)
    }
    return true
  }, [draft, role, step, handleStatus])

  const handleRoleContinue = async () => {
    setSubmitting(true)
    setError('')
    setLoadingMessage('Setting up your account…')

    try {
      const result = await saveStep(1)
      const nextStep = result.nextStep || 2
      setStep(nextStep)
      persistLocalDraft(draft, nextStep)
    } catch (err) {
      setError(
        normalizeOnboardingError(err instanceof Error ? err.message : '', 'Could not save step.')
      )
    } finally {
      setLoadingMessage('')
      setSubmitting(false)
    }
  }

  const handleNext = async () => {
    const roleStorageKey = `otto:onboarding:draft:${requestedRole}`
    const roleStepKey = `otto:onboarding:current-step:${requestedRole}`
    const roleOwnerKey = `otto:onboarding:owner:${requestedRole}`
    if (!canGoNext) return

    setSubmitting(true)
    setError('')

    try {
      if (step === 2) {
        const cleanFirstName = draft.firstName.trim()
        const cleanLastName = draft.lastName.trim()
        const cleanEmail = draft.email.trim()
        const cleanHandle = draft.handle.trim().replace(/^@+/, '')

        if (!cleanFirstName || !cleanLastName || !cleanEmail) {
          throw new Error('Add first name, last name, and email before continuing.')
        }
        if (!isValidEmail(cleanEmail)) {
          throw new Error('Enter a valid email before continuing.')
        }
        if (role === 'creator' && !cleanHandle) {
          throw new Error('Add a profile handle before continuing.')
        }

        setLoadingMessage('Saving your profile…')
        const result = await saveStep(2, {
          firstName: cleanFirstName,
          lastName: cleanLastName,
          email: cleanEmail,
          avatarUrl: draft.avatarUrl,
          handle: cleanHandle,
        })
        setStep(result.nextStep)
        persistLocalDraft(draft, result.nextStep)
        return
      }

      if (step === 3) {
        if (role === 'brand') {
          if (!draft.companyName.trim() || !draft.companyDescription.trim()) {
            throw new Error('Add company name and what your brand does before continuing.')
          }
        } else if (
          !draft.bio.trim() ||
          draft.nicheTags.length === 0 ||
          !draft.mainPlatform ||
          !draft.followerRange
        ) {
          throw new Error(
            'Finish your bio, tags, platform, and follower range before continuing.'
          )
        }

        setLoadingMessage(
          role === 'brand' ? 'Saving your brand details…' : 'Saving your creator details…'
        )
        const result = await saveStep(
          3,
          role === 'brand'
            ? {
                companyName: draft.companyName,
                companyDescription: draft.companyDescription,
                industry: draft.industry,
                website: draft.website,
              }
            : {
                bio: draft.bio,
                nicheTags: draft.nicheTags,
                mainPlatform: draft.mainPlatform,
                followerRange: draft.followerRange,
                handle: normalizedHandle,
              }
        )
        setStep(result.nextStep)
        persistLocalDraft(draft, result.nextStep)
        return
      }

      if (step === 4) {
        setLoadingMessage(
          role === 'brand' ? 'Saving your destination…' : 'Saving your portfolio…'
        )
        const result = await saveStep(
          4,
          role === 'brand'
            ? { brandDestination: draft.brandDestination }
            : {
                mainPlatform: draft.mainPlatform,
                portfolioItems: draft.portfolioItems.map((item) => ({
                  url: item.url,
                  platform: item.platform,
                  caption: item.caption,
                  category: normalizePortfolioCategory(item.category),
                })),
                rateCards: draft.rateCards,
                funFacts: draft.funFacts,
              }
        )
        setStep(result.nextStep)
        persistLocalDraft(draft, result.nextStep)
        return
      }

      if (step === 5) {
        if (role === 'creator') {
          if (!normalizedHandle) {
            throw new Error('Add a profile handle before finishing onboarding.')
          }
          if (!hasMinimumViablePortfolio(draft.portfolioItems)) {
            throw new Error(
              `Add at least ${MIN_PORTFOLIO_ITEMS} valid portfolio videos before finishing onboarding.`
            )
          }
        }

        setLoadingMessage('Finishing onboarding…')
        const result = await saveStep(5, {
          handle: normalizedHandle,
          brandDestination: draft.brandDestination,
        })

        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(roleStepKey)
          window.localStorage.removeItem(roleStorageKey)
          window.localStorage.removeItem(roleOwnerKey)
          window.localStorage.removeItem(LEGACY_ONBOARDING_STORAGE_KEY)
          window.localStorage.removeItem(LEGACY_ONBOARDING_DRAFT_STORAGE_KEY)
        }

        router.push(result.redirectTo || '/dashboard')
      }
    } catch (err) {
      setError(
        normalizeOnboardingError(err instanceof Error ? err.message : '', 'Could not save step.')
      )
    } finally {
      setLoadingMessage('')
      setSubmitting(false)
    }
  }

  const handleBack = () => {
    if (step <= 1 || submitting) return
    const nextStep = step - 1
    setStep(nextStep)
    persistLocalDraft(draft, nextStep)
  }

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || !creatorId) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
    if (!allowedTypes.includes(file.type)) {
      setError('Please upload a JPG, PNG, WebP, GIF, or AVIF image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photos must be 5MB or smaller.')
      return
    }

    setAvatarUploading(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`/api/creators/${creatorId}/avatar`, {
        method: 'POST',
        body: formData,
      })

      const result = (await response.json()) as { error?: string; avatarUrl?: string | null }
      if (!response.ok || !result.avatarUrl) {
        throw new Error(result.error || 'Could not upload profile photo.')
      }

      updateDraft({ avatarUrl: result.avatarUrl })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload profile photo.')
    } finally {
      setAvatarUploading(false)
    }
  }

  const uploadPortfolioVideo = async (event: ChangeEvent<HTMLInputElement>) => {
    const roleStorageKey = `otto:onboarding:draft:${requestedRole}`
    const roleOwnerKey = `otto:onboarding:owner:${requestedRole}`
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file || !creatorId) return

    if (draft.portfolioItems.length >= MAX_PORTFOLIO_ITEMS) {
      setError(`You can add up to ${MAX_PORTFOLIO_ITEMS} portfolio videos.`)
      return
    }

    if (file.size > MAX_VIDEO_SIZE) {
      setError('Videos must be 100MB or smaller.')
      return
    }

    setPortfolioUploading(true)
    setError('')

    try {
      let uploadedVideoUrl = ''
      let uploadedPlatform = ''
      let uploadedThumbnailUrl: string | null = null

      const uploadUrlResponse = await fetch('/api/portfolio/create-direct-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId,
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        }),
      })

      if (uploadUrlResponse.status === 503) {
        // Fallback to Vercel Blob direct server upload when Cloudflare Stream is not configured.
        const blobFormData = new FormData()
        blobFormData.append('creatorId', creatorId)
        blobFormData.append('file', file)

        const blobResponse = await fetch('/api/portfolio/upload-video', {
          method: 'POST',
          body: blobFormData,
        })
        const blobResult = (await blobResponse.json()) as {
          error?: string
          videoUrl?: string
          platform?: string
          thumbnailUrl?: string | null
        }

        if (!blobResponse.ok || !blobResult.videoUrl) {
          throw new Error(blobResult.error || 'Could not upload video.')
        }

        uploadedVideoUrl = blobResult.videoUrl
        uploadedPlatform = blobResult.platform || 'Direct'
        uploadedThumbnailUrl = blobResult.thumbnailUrl || null
      } else {
        const result = (await uploadUrlResponse.json()) as {
          error?: string
          uploadUrl?: string
          videoUrl?: string
          platform?: string
          thumbnailUrl?: string | null
        }

        if (!uploadUrlResponse.ok || !result.uploadUrl || !result.videoUrl) {
          throw new Error(result.error || 'Could not prepare video upload.')
        }

        const directFormData = new FormData()
        directFormData.append('file', file)
        const cloudflareUpload = await fetch(result.uploadUrl, {
          method: 'POST',
          body: directFormData,
        })

        if (!cloudflareUpload.ok) {
          throw new Error(
            'Cloudflare could not accept the video upload. Try a shorter MP4 or MOV file.'
          )
        }

        uploadedVideoUrl = result.videoUrl
        uploadedPlatform = result.platform || 'Cloudflare'
        uploadedThumbnailUrl = result.thumbnailUrl || null
      }

      setDraft((prev) => {
        const detectedPlatform =
          uploadedPlatform || detectPortfolioPlatform(uploadedVideoUrl, prev.mainPlatform)
        const next = mergeDraft(prev, {
          portfolioItems: [
            {
              url: uploadedVideoUrl,
              platform: detectedPlatform,
              caption: '',
              category: inferPortfolioCategory({ caption: '', platform: detectedPlatform }),
              thumbnailUrl: uploadedThumbnailUrl,
            },
            ...prev.portfolioItems,
          ],
        })

        if (typeof window !== 'undefined') {
          window.localStorage.setItem(roleStorageKey, JSON.stringify(next))
          if (userId) window.localStorage.setItem(roleOwnerKey, userId)
        }

        return next
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload video.')
    } finally {
      setPortfolioUploading(false)
    }
  }

  const removePortfolioItem = async (index: number) => {
    const item = draft.portfolioItems[index]
    if (!item) return

    const nextItems = draft.portfolioItems.filter((_, currentIndex) => currentIndex !== index)
    updateDraft({ portfolioItems: nextItems })

    if (!creatorId || !isDirectVideoUrl(item.url)) return

    await fetch('/api/portfolio/remove-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorId, videoUrl: item.url }),
    }).catch(() => undefined)
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-canvas">
        <OnboardingHeader />
        <main className="mx-auto max-w-4xl px-5 pb-12 pt-28 sm:px-8">
          <SkeletonCard lines={4} />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <OnboardingHeader />
      <main className="mx-auto w-full max-w-6xl px-5 pb-12 pt-28 sm:px-8">
        <div
          className={`grid gap-6 lg:items-start ${
            role === 'creator' && step === 5
              ? 'lg:grid-cols-1'
              : 'lg:grid-cols-[minmax(0,1fr)_360px]'
          }`}
        >
          <section>
            <OnboardingProgressBar step={step} />

            {error && (
              <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <Card padding="lg">
              {step === 1 && (
                <StepWelcome role={role} onSelectRole={(nextRole) => updateDraft({ role: nextRole })} />
              )}

              {step === 2 && (
                <StepBasicInfo
                  role={role}
                  draft={draft}
                  creatorId={creatorId}
                  normalizedHandle={normalizedHandle}
                  creatorHandle={creatorHandle}
                  handleStatus={handleStatus}
                  avatarUploading={avatarUploading}
                  submitting={submitting}
                  onUpdate={updateDraft}
                  onUploadAvatar={uploadAvatar}
                />
              )}

              {step === 3 && <StepAbout role={role} draft={draft} onUpdate={updateDraft} />}

              {step === 4 && (
                <StepPortfolio
                  role={role}
                  draft={draft}
                  viablePortfolioCount={viablePortfolioCount}
                  portfolioUploading={portfolioUploading}
                  onUpdate={updateDraft}
                  onUploadVideo={uploadPortfolioVideo}
                  onRemoveVideo={(idx) => void removePortfolioItem(idx)}
                />
              )}

              {step === 5 && (
                <StepReview
                  role={role}
                  draft={draft}
                  creatorId={creatorId}
                  creatorHandle={creatorHandle}
                  creatorPreviewName={creatorPreviewName}
                  publicCreatorPreviewPath={publicCreatorPreviewPath}
                  viablePortfolioCount={viablePortfolioCount}
                />
              )}

              <div className="mt-10 flex items-center justify-between gap-4 border-t border-border pt-6">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={step === 1 || submitting}
                  leftIcon={<ChevronLeft className="h-4 w-4" />}
                  onClick={handleBack}
                >
                  Back
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  loading={submitting}
                  disabled={!canGoNext}
                  rightIcon={step < 5 ? <ChevronRight className="h-4 w-4" /> : undefined}
                  onClick={step === 1 ? () => void handleRoleContinue() : () => void handleNext()}
                >
                  {submitting
                    ? loadingMessage || 'Saving…'
                    : step === 5
                      ? role === 'creator'
                        ? 'Finish & Go to Dashboard'
                        : draft.brandDestination === '/jobs/new'
                          ? 'Finish & Post First Job'
                          : 'Finish & Go to Dashboard'
                      : 'Next'}
                </Button>
              </div>
            </Card>
          </section>

          {!(role === 'creator' && step === 5) && (
            <OnboardingSidebar
              role={role}
              creatorHandle={creatorHandle}
              brandDestination={draft.brandDestination}
            />
          )}
        </div>
      </main>
    </div>
  )
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas">
          <OnboardingHeader />
          <main className="mx-auto max-w-4xl px-5 pb-12 pt-28 sm:px-8">
            <SkeletonCard lines={4} />
          </main>
        </div>
      }
    >
      <OnboardingPageContent />
    </Suspense>
  )
}
