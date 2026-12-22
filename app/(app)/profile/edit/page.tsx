'use client'

import { ChangeEvent, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check } from 'lucide-react'
import { Badge, Button, Card, SkeletonCard, Tabs } from '@/components/ui'
import {
  PORTFOLIO_CATEGORIES,
  detectPortfolioPlatform,
  inferPortfolioCategory,
  inferPortfolioThumbnail,
  isManagedPortfolioVideoUrl,
  isRealPortfolioVideoUrl,
  normalizePortfolioCategory,
} from '@/lib/portfolio-media'
import {
  MAX_PORTFOLIO_ITEMS,
  MAX_VIDEO_SIZE,
  MIN_PORTFOLIO_ITEMS,
  PORTFOLIO_TAB_STORAGE_KEY,
  STEPS,
  createBrandSnapshot,
  createCreatorSnapshot,
  normalizePortfolioDrafts,
  type BackgroundStyle,
  type CreatorDraftSnapshot,
  type HealthChecklistItem,
  type PortfolioDraft,
  type RateCardDraft,
  type Role,
} from '@/components/profile/types'
import { ProfileHealthScore } from '@/components/profile/ProfileHealthScore'
import { BrandProfileEditor } from '@/components/profile/BrandProfileEditor'
import { CreatorBasicInfoSection } from '@/components/profile/CreatorBasicInfoSection'
import { CreatorStatsSection } from '@/components/profile/CreatorStatsSection'
import { CreatorPortfolioSection } from '@/components/profile/CreatorPortfolioSection'
import { CreatorReviewSection } from '@/components/profile/CreatorReviewSection'

type CreatorApiResponse = {
  id: string
  userId: string
  fullName: string
  handle: string
  bio: string
  avatarUrl: string | null
  mainPlatform: string
  followerRange: string
  incomeRange: string
  nicheTags: string[]
  introVideoUrl?: string
  backgroundStyle?: BackgroundStyle
  bookingUrl?: string | null
  rateCards?: Array<{
    rateName?: string
    ratePrice?: string
    rateDesc?: string
    rate_name?: string
    rate_price?: string
    rate_desc?: string
  }>
  funFacts?: Array<string | { fact: string }>
  portfolioItems: Array<{
    id: string
    url: string
    platform: string | null
    caption: string | null
    category?: string | null
    thumbnail_url?: string | null
  }>
}

type BrandApiResponse = {
  id: string
  company_name?: string | null
  bio?: string | null
  logo_url?: string | null
  industry?: string | null
  website?: string | null
}

function ProfileEditPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const saveSuccessTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [role, setRole] = useState<Role | null>(null)

  const [brandId, setBrandId] = useState('')
  const [creatorId, setCreatorId] = useState('')

  const [step, setStep] = useState(0)
  const [activeTab, setActiveTab] = useState<'profile' | 'portfolio'>('profile')
  const [fullName, setFullName] = useState('')
  const [handle, setHandle] = useState('')
  const [bio, setBio] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [mainPlatform, setMainPlatform] = useState<string>('tiktok')
  const [followerRange, setFollowerRange] = useState('')
  const [incomeRange, setIncomeRange] = useState('')
  const [nicheInput, setNicheInput] = useState('')
  const [portfolioItems, setPortfolioItems] = useState<PortfolioDraft[]>([])
  const [introVideoUrl, setIntroVideoUrl] = useState('')
  const [backgroundStyle, setBackgroundStyle] = useState<BackgroundStyle>('plain')
  const [bookingUrl, setBookingUrl] = useState('')
  const [rateCards, setRateCards] = useState<RateCardDraft[]>([])
  const [funFacts, setFunFacts] = useState<string[]>([])
  const [introVideoUploading, setIntroVideoUploading] = useState(false)
  const [introVideoUploadProgress, setIntroVideoUploadProgress] = useState(0)
  const [portfolioFilterTab, setPortfolioFilterTab] =
    useState<(typeof PORTFOLIO_CATEGORIES)[number]>('All')
  const [videoUploading, setVideoUploading] = useState(false)
  const [videoUploadProgress, setVideoUploadProgress] = useState(0)

  const [companyName, setCompanyName] = useState('')
  const [companyDescription, setCompanyDescription] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [industry, setIndustry] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')

  const [initialCreatorSnapshot, setInitialCreatorSnapshot] = useState('')
  const [initialBrandSnapshot, setInitialBrandSnapshot] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined') return
    const storedTab = window.localStorage.getItem(PORTFOLIO_TAB_STORAGE_KEY)
    if (
      storedTab &&
      PORTFOLIO_CATEGORIES.includes(storedTab as (typeof PORTFOLIO_CATEGORIES)[number])
    ) {
      setPortfolioFilterTab(storedTab as (typeof PORTFOLIO_CATEGORIES)[number])
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(PORTFOLIO_TAB_STORAGE_KEY, portfolioFilterTab)
  }, [portfolioFilterTab])

  useEffect(() => {
    const load = async () => {
      try {
        const [creatorRes, brandRes] = await Promise.all([
          fetch('/api/creators/me', { cache: 'no-store' }),
          fetch('/api/brands/me', { cache: 'no-store' }),
        ])

        if (creatorRes.status === 401 && brandRes.status === 401) {
          router.push('/login')
          return
        }

        if (creatorRes.ok) {
          const profile = (await creatorRes.json()) as CreatorApiResponse
          setRole('creator')
          setCreatorId(profile.id)

          const nextPortfolioItems = (profile.portfolioItems || [])
            .slice(0, MAX_PORTFOLIO_ITEMS)
            .map((item) => ({
              id: item.id,
              url: item.url,
              platform: detectPortfolioPlatform(
                item.url,
                item.platform || profile.mainPlatform || 'tiktok'
              ),
              caption: item.caption || '',
              category: normalizePortfolioCategory(
                item.category ||
                  inferPortfolioCategory({ caption: item.caption, platform: item.platform })
              ),
              thumbnailUrl: item.thumbnail_url || null,
            }))

          const normalizedRates: RateCardDraft[] = (profile.rateCards || []).map((card) => ({
            rateName: card.rateName ?? card.rate_name ?? '',
            ratePrice: card.ratePrice ?? card.rate_price ?? '',
            rateDesc: card.rateDesc ?? card.rate_desc ?? '',
          }))

          const normalizedFacts: string[] = (profile.funFacts || [])
            .map((f) => (typeof f === 'string' ? f : f.fact || ''))
            .filter(Boolean)

          const nextCreator: CreatorDraftSnapshot = {
            fullName: profile.fullName || '',
            handle: profile.handle || '',
            bio: profile.bio || '',
            avatarUrl: profile.avatarUrl || '',
            mainPlatform: profile.mainPlatform || 'tiktok',
            followerRange: profile.followerRange || '',
            incomeRange: profile.incomeRange || '',
            nicheInput: (profile.nicheTags || []).join(', '),
            introVideoUrl: profile.introVideoUrl || '',
            backgroundStyle: profile.backgroundStyle || 'plain',
            bookingUrl: profile.bookingUrl || '',
            rateCards: normalizedRates,
            funFacts: normalizedFacts,
            portfolioItems: normalizePortfolioDrafts(nextPortfolioItems),
          }

          setFullName(nextCreator.fullName)
          setHandle(nextCreator.handle)
          setBio(nextCreator.bio)
          setAvatarUrl(nextCreator.avatarUrl)
          setMainPlatform(nextCreator.mainPlatform)
          setFollowerRange(nextCreator.followerRange)
          setIncomeRange(nextCreator.incomeRange)
          setNicheInput(nextCreator.nicheInput)
          setPortfolioItems(nextPortfolioItems)
          setIntroVideoUrl(nextCreator.introVideoUrl)
          setBackgroundStyle(nextCreator.backgroundStyle)
          setBookingUrl(nextCreator.bookingUrl)
          setRateCards(normalizedRates)
          setFunFacts(normalizedFacts)
          setInitialCreatorSnapshot(createCreatorSnapshot(nextCreator))

          if (searchParams.get('tab') === 'portfolio') {
            setActiveTab('portfolio')
            setStep(2)
          }

          setLoading(false)
          return
        }

        if (brandRes.ok) {
          const brandRow = (await brandRes.json()) as BrandApiResponse
          setRole('brand')
          setBrandId(brandRow.id)

          const nextBrand = {
            companyName: brandRow.company_name || '',
            companyDescription: brandRow.bio || '',
            logoUrl: brandRow.logo_url || '',
            industry: brandRow.industry || '',
            websiteUrl: brandRow.website || '',
          }

          setCompanyName(nextBrand.companyName)
          setCompanyDescription(nextBrand.companyDescription)
          setLogoUrl(nextBrand.logoUrl)
          setIndustry(nextBrand.industry)
          setWebsiteUrl(nextBrand.websiteUrl)
          setInitialBrandSnapshot(createBrandSnapshot(nextBrand))
          setLoading(false)
          return
        }

        setStatusMessage('No profile found yet. Complete onboarding first.')
      } catch {
        setStatusMessage('Could not load profile.')
      } finally {
        setLoading(false)
      }
    }

    void load()

    return () => {
      if (saveSuccessTimeoutRef.current) clearTimeout(saveSuccessTimeoutRef.current)
    }
  }, [router, searchParams])

  const canMoveForward = useMemo(() => {
    if (role !== 'creator') return true
    if (step === 0) {
      return Boolean(fullName.trim() && handle.trim() && bio.trim() && mainPlatform)
    }
    if (step === 2) {
      return (
        portfolioItems.filter((item) => isRealPortfolioVideoUrl(item.url || '')).length >=
        MIN_PORTFOLIO_ITEMS
      )
    }
    return true
  }, [bio, fullName, handle, mainPlatform, portfolioItems, role, step])

  const currentCreatorSnapshot = useMemo(
    () =>
      createCreatorSnapshot({
        fullName,
        handle,
        bio,
        avatarUrl,
        mainPlatform,
        followerRange,
        incomeRange,
        nicheInput,
        introVideoUrl,
        backgroundStyle,
        bookingUrl,
        rateCards,
        funFacts,
        portfolioItems: normalizePortfolioDrafts(portfolioItems),
      }),
    [
      avatarUrl,
      backgroundStyle,
      bio,
      bookingUrl,
      followerRange,
      fullName,
      handle,
      incomeRange,
      introVideoUrl,
      mainPlatform,
      nicheInput,
      portfolioItems,
      rateCards,
      funFacts,
    ]
  )

  const currentBrandSnapshot = useMemo(
    () =>
      createBrandSnapshot({ companyName, companyDescription, logoUrl, industry, websiteUrl }),
    [companyDescription, companyName, industry, logoUrl, websiteUrl]
  )

  const creatorHasUnsavedChanges =
    role === 'creator' &&
    !loading &&
    Boolean(initialCreatorSnapshot) &&
    currentCreatorSnapshot !== initialCreatorSnapshot
  const brandHasUnsavedChanges =
    role === 'brand' &&
    !loading &&
    Boolean(initialBrandSnapshot) &&
    currentBrandSnapshot !== initialBrandSnapshot
  const hasUnsavedChanges = creatorHasUnsavedChanges || brandHasUnsavedChanges
  const showSaveBar =
    role === 'brand' ? hasUnsavedChanges : hasUnsavedChanges || step === STEPS.length - 1

  const markSaved = (snapshot: string) => {
    if (role === 'creator') setInitialCreatorSnapshot(snapshot)
    if (role === 'brand') setInitialBrandSnapshot(snapshot)
    setSaveSuccess(true)
    if (saveSuccessTimeoutRef.current) clearTimeout(saveSuccessTimeoutRef.current)
    saveSuccessTimeoutRef.current = setTimeout(() => setSaveSuccess(false), 2200)
  }

  const cleanupDirectVideo = async (videoUrl: string) => {
    if (!creatorId || !isManagedPortfolioVideoUrl(videoUrl)) return

    await fetch('/api/portfolio/remove-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorId, videoUrl }),
    }).catch(() => undefined)
  }

  const addPortfolioItem = () => {
    if (portfolioItems.length >= MAX_PORTFOLIO_ITEMS) return
    setPortfolioItems((prev) => [
      ...prev,
      {
        id: `new-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        url: '',
        platform: mainPlatform || 'tiktok',
        caption: '',
        category: 'Tech & Apps',
        thumbnailUrl: null,
      },
    ])
    setSaveSuccess(false)
    setStatusMessage('')
  }

  const updatePortfolioItem = (id: string, key: keyof PortfolioDraft, value: string) => {
    setPortfolioItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const next = { ...item, [key]: value }
        if (key === 'url' || key === 'platform') {
          const nextPlatform = detectPortfolioPlatform(
            key === 'url' ? value : next.url,
            key === 'platform' ? value : next.platform
          )
          next.platform = nextPlatform
          next.thumbnailUrl = inferPortfolioThumbnail(next.url, nextPlatform)
        }
        return next
      })
    )
    setSaveSuccess(false)
    setStatusMessage('')
  }

  const removePortfolioItem = async (id: string) => {
    const itemToRemove = portfolioItems.find((item) => item.id === id)
    setPortfolioItems((prev) => prev.filter((item) => item.id !== id))
    setSaveSuccess(false)
    setStatusMessage('')

    if (itemToRemove?.url && isManagedPortfolioVideoUrl(itemToRemove.url)) {
      await cleanupDirectVideo(itemToRemove.url)
    }
  }

  const validPortfolioCount = portfolioItems.filter((item) =>
    isRealPortfolioVideoUrl(item.url || '')
  ).length

  const nicheTags = useMemo(
    () =>
      nicheInput
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    [nicheInput]
  )

  const healthChecklist = useMemo<HealthChecklistItem[]>(
    () => [
      {
        id: 'avatar',
        label: 'Add a profile photo',
        done: Boolean(avatarUrl.trim()),
        weight: 12,
        ctaLabel: 'Go to Basic Info',
        onJump: () => {
          setActiveTab('profile')
          setStep(0)
        },
      },
      {
        id: 'name-handle',
        label: 'Set your full name and handle',
        done: Boolean(fullName.trim() && handle.trim()),
        weight: 14,
        ctaLabel: 'Edit name + handle',
        onJump: () => {
          setActiveTab('profile')
          setStep(0)
        },
      },
      {
        id: 'bio',
        label: 'Write a clear creator bio (40+ chars)',
        done: bio.trim().length >= 40,
        weight: 14,
        ctaLabel: 'Improve bio',
        onJump: () => {
          setActiveTab('profile')
          setStep(0)
        },
      },
      {
        id: 'followers',
        label: 'Set your follower range',
        done: Boolean(followerRange.trim()),
        weight: 14,
        ctaLabel: 'Set follower range',
        onJump: () => {
          setActiveTab('profile')
          setStep(1)
        },
      },
      {
        id: 'niches',
        label: 'Add at least 2 niche tags',
        done: nicheTags.length >= 2,
        weight: 12,
        ctaLabel: 'Add niche tags',
        onJump: () => {
          setActiveTab('profile')
          setStep(1)
        },
      },
      {
        id: 'portfolio-minimum',
        label: `Upload at least ${MIN_PORTFOLIO_ITEMS} portfolio videos`,
        done: validPortfolioCount >= MIN_PORTFOLIO_ITEMS,
        weight: 24,
        ctaLabel: 'Open portfolio',
        onJump: () => {
          setActiveTab('portfolio')
          setStep(2)
        },
      },
      {
        id: 'portfolio-captions',
        label: 'Add titles to each portfolio video',
        done:
          portfolioItems.length > 0 &&
          portfolioItems.every((item) => item.caption.trim().length >= 8),
        weight: 10,
        ctaLabel: 'Review video titles',
        onJump: () => {
          setActiveTab('portfolio')
          setStep(2)
        },
      },
    ],
    [
      avatarUrl,
      bio,
      followerRange,
      fullName,
      handle,
      nicheTags.length,
      portfolioItems,
      validPortfolioCount,
    ]
  )

  const healthScore = useMemo(() => {
    const total = healthChecklist.reduce((sum, item) => sum + item.weight, 0)
    const earned = healthChecklist.reduce((sum, item) => sum + (item.done ? item.weight : 0), 0)
    if (!total) return 0
    return Math.min(100, Math.round((earned / total) * 100))
  }, [healthChecklist])

  const uploadCreatorAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !creatorId) return

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
    if (!allowedTypes.includes(file.type)) {
      setStatusMessage('Please upload a JPG, PNG, WebP, GIF, or AVIF image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage('Profile photos must be 5MB or smaller.')
      return
    }

    setAvatarUploading(true)
    setSaveSuccess(false)
    setStatusMessage('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`/api/creators/${creatorId}/avatar`, {
        method: 'POST',
        body: formData,
      })

      const result = (await response.json()) as {
        error?: string
        avatarUrl?: string | null
      }
      if (!response.ok || !result.avatarUrl) {
        setStatusMessage(result.error || 'Could not upload profile photo.')
        return
      }

      setAvatarUrl(result.avatarUrl)
      setStatusMessage('Profile photo ready to save.')
    } catch {
      setStatusMessage('Could not upload profile photo.')
    } finally {
      setAvatarUploading(false)
    }
  }

  const uploadVideoFile = async (
    file: File,
    fileNameOverride: string,
    onProgress: (pct: number) => void
  ): Promise<{
    videoUrl: string
    platform: string
    title: string
    thumbnailUrl: string | null
  }> => {
    const uploadUrlResponse = await fetch('/api/portfolio/create-direct-upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creatorId,
        fileName: fileNameOverride,
        fileType: file.type,
        fileSize: file.size,
      }),
    })

    if (uploadUrlResponse.status === 503) {
      const blobFormData = new FormData()
      blobFormData.append('creatorId', creatorId)
      blobFormData.append('file', file)
      onProgress(40)

      const blobRes = await fetch('/api/portfolio/upload-video', {
        method: 'POST',
        body: blobFormData,
      })
      const blobData = (await blobRes.json()) as {
        error?: string
        videoUrl?: string
        platform?: string
        title?: string
        thumbnailUrl?: string | null
      }

      if (!blobRes.ok || !blobData.videoUrl) {
        throw new Error(blobData.error || 'Could not upload video.')
      }

      onProgress(100)
      return {
        videoUrl: blobData.videoUrl,
        platform: blobData.platform || 'Direct',
        title: blobData.title || 'Untitled video',
        thumbnailUrl: blobData.thumbnailUrl || null,
      }
    }

    const preparedUpload = (await uploadUrlResponse.json()) as {
      error?: string
      uploadUrl?: string
      videoUrl?: string
      title?: string
      platform?: string
      thumbnailUrl?: string | null
    }

    if (!uploadUrlResponse.ok || !preparedUpload.uploadUrl || !preparedUpload.videoUrl) {
      throw new Error(preparedUpload.error || 'Could not prepare video upload.')
    }

    const xhr = new XMLHttpRequest()
    const uploadResult = await new Promise<{ status: number }>((resolve, reject) => {
      xhr.open('POST', preparedUpload.uploadUrl || '')
      xhr.upload.onprogress = (progressEvent) => {
        if (progressEvent.lengthComputable) {
          onProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100))
        }
      }
      xhr.onerror = () => reject(new Error('Upload failed'))
      xhr.onload = () => resolve({ status: xhr.status })
      const directFormData = new FormData()
      directFormData.append('file', file)
      xhr.send(directFormData)
    })

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      throw new Error(
        'Cloudflare could not accept the video upload. Try a shorter MP4 or MOV file.'
      )
    }

    return {
      videoUrl: preparedUpload.videoUrl,
      platform: preparedUpload.platform || 'Cloudflare',
      title: preparedUpload.title || 'Untitled video',
      thumbnailUrl: preparedUpload.thumbnailUrl || null,
    }
  }

  const uploadIntroVideo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !creatorId) return

    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']
    const extension = file.name.split('.').pop()?.toLowerCase() || ''
    if (!allowedTypes.includes(file.type) && !['mp4', 'mov', 'webm', 'm4v'].includes(extension)) {
      setStatusMessage('Upload an MP4, MOV, or WebM intro video.')
      return
    }
    if (file.size > MAX_VIDEO_SIZE) {
      setStatusMessage('Intro videos must be 100MB or smaller.')
      return
    }

    setIntroVideoUploading(true)
    setIntroVideoUploadProgress(0)
    setSaveSuccess(false)
    setStatusMessage('')

    try {
      const uploaded = await uploadVideoFile(
        file,
        `intro-${file.name}`,
        setIntroVideoUploadProgress
      )
      setIntroVideoUrl(uploaded.videoUrl)
      setIntroVideoUploadProgress(100)
      setStatusMessage('Intro video uploaded. Save changes to publish it to your public profile.')
      setActiveTab('profile')
      setStep(0)
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not upload intro video.')
    } finally {
      setIntroVideoUploading(false)
      window.setTimeout(() => setIntroVideoUploadProgress(0), 500)
    }
  }

  const uploadPortfolioVideo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !creatorId) return

    if (portfolioItems.length >= MAX_PORTFOLIO_ITEMS) {
      setStatusMessage(`You can only add up to ${MAX_PORTFOLIO_ITEMS} videos.`)
      return
    }

    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v']
    const extension = file.name.split('.').pop()?.toLowerCase() || ''
    if (!allowedTypes.includes(file.type) && !['mp4', 'mov', 'webm', 'm4v'].includes(extension)) {
      setStatusMessage('Upload an MP4, MOV, or WebM video.')
      return
    }
    if (file.size > MAX_VIDEO_SIZE) {
      setStatusMessage('Videos must be 100MB or smaller.')
      return
    }

    setVideoUploading(true)
    setVideoUploadProgress(0)
    setSaveSuccess(false)
    setStatusMessage('')

    try {
      const uploaded = await uploadVideoFile(file, file.name, setVideoUploadProgress)
      setPortfolioItems((prev) =>
        [
          {
            id: `new-upload-${Date.now()}-${Math.random().toString(16).slice(2)}`,
            url: uploaded.videoUrl,
            platform: uploaded.platform,
            caption: uploaded.title,
            category: inferPortfolioCategory({
              caption: uploaded.title,
              platform: uploaded.platform,
            }),
            thumbnailUrl: uploaded.thumbnailUrl,
          },
          ...prev,
        ].slice(0, MAX_PORTFOLIO_ITEMS)
      )
      setVideoUploadProgress(100)
      setStatusMessage('Video uploaded. Save changes to publish it to your profile.')
      setStep(2)
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not upload video.')
    } finally {
      setVideoUploading(false)
      window.setTimeout(() => setVideoUploadProgress(0), 500)
    }
  }

  const submitCreator = async () => {
    if (!creatorId) return

    if (validPortfolioCount < MIN_PORTFOLIO_ITEMS) {
      setStatusMessage(`Add at least ${MIN_PORTFOLIO_ITEMS} real portfolio videos before saving.`)
      return
    }

    setSaving(true)
    setSaveSuccess(false)
    setStatusMessage('')

    try {
      const payload = {
        fullName: fullName.trim(),
        handle: handle.trim().replace(/^@+/, ''),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim() || null,
        mainPlatform,
        followerRange,
        incomeRange,
        nicheTags: nicheInput
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 8),
        introVideoUrl: introVideoUrl.trim() || null,
        backgroundStyle,
        bookingUrl: bookingUrl.trim() || null,
        rateCards,
        funFacts,
        portfolioItems: normalizePortfolioDrafts(portfolioItems),
      }

      const response = await fetch(`/api/creators/${creatorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const result = (await response.json()) as { error?: string }
      if (!response.ok) {
        setStatusMessage(result.error || 'Could not save profile.')
        return
      }

      setStatusMessage('Profile updated.')
      markSaved(
        createCreatorSnapshot({
          fullName,
          handle,
          bio,
          avatarUrl,
          mainPlatform,
          followerRange,
          incomeRange,
          nicheInput,
          introVideoUrl,
          backgroundStyle,
          bookingUrl,
          rateCards,
          funFacts,
          portfolioItems: normalizePortfolioDrafts(portfolioItems),
        })
      )
    } catch {
      setStatusMessage('Could not save profile.')
    } finally {
      setSaving(false)
    }
  }

  const submitBrand = async () => {
    if (!brandId) return
    setSaving(true)
    setSaveSuccess(false)
    setStatusMessage('')

    try {
      const response = await fetch(`/api/brands/${brandId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: companyName,
          bio: companyDescription,
          logo_url: logoUrl,
          industry,
          website: websiteUrl,
        }),
      })

      const result = (await response.json()) as { error?: string }
      if (!response.ok) {
        setStatusMessage(result.error || 'Could not save brand profile.')
        return
      }

      setStatusMessage('Brand profile updated.')
      markSaved(
        createBrandSnapshot({ companyName, companyDescription, logoUrl, industry, websiteUrl })
      )
    } catch {
      setStatusMessage('Could not save brand profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8">
        <SkeletonCard hasAvatar lines={4} />
      </div>
    )
  }

  if (role === 'brand') {
    return (
      <BrandProfileEditor
        brandId={brandId}
        companyName={companyName}
        companyDescription={companyDescription}
        logoUrl={logoUrl}
        industry={industry}
        websiteUrl={websiteUrl}
        saving={saving}
        saveSuccess={saveSuccess}
        hasUnsavedChanges={hasUnsavedChanges}
        statusMessage={statusMessage}
        onChangeCompanyName={setCompanyName}
        onChangeCompanyDescription={setCompanyDescription}
        onChangeLogoUrl={setLogoUrl}
        onChangeIndustry={setIndustry}
        onChangeWebsiteUrl={setWebsiteUrl}
        onSave={() => void submitBrand()}
      />
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-3xl px-6 py-8 pb-32">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="section-label mb-1">Creator profile</p>
            <h1 className="font-display text-[clamp(28px,5vw,40px)] leading-none text-ink">
              Edit profile
            </h1>
          </div>
          <Link
            href={
              handle.trim()
                ? `/${handle.trim().replace(/^@+/, '').toLowerCase()}`
                : creatorId
                  ? `/creators/${creatorId}`
                  : '/creators'
            }
            className="inline-flex items-center justify-center rounded-xl border border-border bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-ink/30"
          >
            View public profile
          </Link>
        </div>

        {role === 'creator' && fullName && handle && (
          <div className="mb-4">
            <Tabs
              fullWidth
              value={activeTab}
              onChange={(id) => {
                if (id === 'portfolio') {
                  setActiveTab('portfolio')
                  setStep(2)
                } else {
                  setActiveTab('profile')
                  setStep(0)
                }
              }}
              items={[
                { id: 'profile', label: 'Edit Profile' },
                { id: 'portfolio', label: 'Update Portfolio', count: portfolioItems.length },
              ]}
            />
          </div>
        )}

        <ProfileHealthScore score={healthScore} checklist={healthChecklist} />

        <Card padding="sm" className="mb-6">
          <div className="flex items-center gap-2">
            {STEPS.map((stepLabel, index) => (
              <button
                key={stepLabel}
                type="button"
                onClick={() => setStep(index)}
                className="flex flex-1 items-center gap-2 text-left"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    step >= index ? 'bg-accent text-ink' : 'bg-[#f0f0ec] text-muted'
                  }`}
                >
                  {index + 1}
                </div>
                <p
                  className={`hidden text-xs sm:block ${
                    step === index ? 'font-semibold text-ink' : 'text-muted'
                  }`}
                >
                  {stepLabel}
                </p>
                {index < STEPS.length - 1 && <div className="h-px flex-1 bg-border" />}
              </button>
            ))}
          </div>
        </Card>

        <Card padding="lg">
          {step === 0 && (
            <CreatorBasicInfoSection
              fullName={fullName}
              handle={handle}
              bio={bio}
              avatarUrl={avatarUrl}
              mainPlatform={mainPlatform}
              introVideoUrl={introVideoUrl}
              backgroundStyle={backgroundStyle}
              bookingUrl={bookingUrl}
              rateCards={rateCards}
              funFacts={funFacts}
              avatarUploading={avatarUploading}
              introVideoUploading={introVideoUploading}
              introVideoUploadProgress={introVideoUploadProgress}
              saving={saving}
              hasUnsavedChanges={creatorHasUnsavedChanges}
              onChangeFullName={setFullName}
              onChangeHandle={setHandle}
              onChangeBio={setBio}
              onChangeMainPlatform={setMainPlatform}
              onChangeBackgroundStyle={setBackgroundStyle}
              onChangeBookingUrl={setBookingUrl}
              onChangeRateCards={setRateCards}
              onChangeFunFacts={setFunFacts}
              onRemoveAvatar={() => {
                setAvatarUrl('')
                setSaveSuccess(false)
                setStatusMessage('')
              }}
              onRemoveIntroVideo={() => {
                setIntroVideoUrl('')
                setSaveSuccess(false)
                setStatusMessage('Intro video removed. Save changes to update your public profile.')
              }}
              onUploadAvatar={uploadCreatorAvatar}
              onUploadIntroVideo={uploadIntroVideo}
            />
          )}

          {step === 1 && (
            <CreatorStatsSection
              followerRange={followerRange}
              incomeRange={incomeRange}
              nicheInput={nicheInput}
              onChangeFollowerRange={setFollowerRange}
              onChangeIncomeRange={setIncomeRange}
              onChangeNicheInput={setNicheInput}
            />
          )}

          {step === 2 && (
            <CreatorPortfolioSection
              portfolioItems={portfolioItems}
              validPortfolioCount={validPortfolioCount}
              portfolioFilterTab={portfolioFilterTab}
              videoUploading={videoUploading}
              videoUploadProgress={videoUploadProgress}
              saving={saving}
              onChangeFilterTab={setPortfolioFilterTab}
              onUploadVideo={uploadPortfolioVideo}
              onAddYouTubeLink={addPortfolioItem}
              onUpdateItem={updatePortfolioItem}
              onRemoveItem={(id) => void removePortfolioItem(id)}
            />
          )}

          {step === 3 && (
            <CreatorReviewSection
              fullName={fullName}
              handle={handle}
              mainPlatform={mainPlatform}
              followerRange={followerRange}
              incomeRange={incomeRange}
              validPortfolioCount={validPortfolioCount}
              totalPortfolioCount={portfolioItems.length}
            />
          )}
        </Card>

        {statusMessage && (
          <div
            className={`mt-4 rounded-xl px-4 py-3 text-sm font-medium ${
              statusMessage.includes('updated')
                ? 'bg-accent text-ink'
                : 'border border-border bg-white text-muted'
            }`}
          >
            {statusMessage}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={step === 0 || saving}
            onClick={() => setStep((prev) => Math.max(0, prev - 1))}
          >
            Back
          </Button>

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              variant="primary"
              disabled={!canMoveForward || saving}
              onClick={() => setStep((prev) => Math.min(STEPS.length - 1, prev + 1))}
            >
              Continue
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              loading={saving}
              disabled={!canMoveForward}
              onClick={() => void submitCreator()}
            >
              {saving ? 'Saving changes...' : 'Save Changes'}
            </Button>
          )}
        </div>
      </div>

      {showSaveBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-6 py-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {hasUnsavedChanges
                  ? 'You have unsaved changes'
                  : 'Ready to publish your latest edits'}
              </p>
              <p className="text-xs text-muted">
                {saveSuccess
                  ? 'Saved successfully.'
                  : avatarUploading || videoUploading || introVideoUploading
                    ? 'Uploads finish first, then save your profile.'
                    : 'Save to update your public profile.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {saveSuccess && (
                <Badge variant="success" size="md">
                  <Check className="h-3.5 w-3.5" /> Saved
                </Badge>
              )}
              {hasUnsavedChanges && (
                <Button
                  type="button"
                  variant="primary"
                  loading={saving}
                  disabled={avatarUploading || videoUploading}
                  onClick={() => void submitCreator()}
                >
                  {saving ? 'Saving changes...' : 'Save Changes'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ProfileEditPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-6 py-8">
          <SkeletonCard hasAvatar lines={4} />
        </div>
      }
    >
      <ProfileEditPageContent />
    </Suspense>
  )
}
