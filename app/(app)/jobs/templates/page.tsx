'use client'

import Link from 'next/link'
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui'

const TEMPLATES = [
  {
    id: 'testimonial',
    title: 'Product Testimonial Sprint',
    budget: '$400–$700',
    timeline: 'Within 1 week',
    platforms: ['TikTok', 'Instagram Reels'],
    description:
      '3 natural, handheld testimonial videos highlighting a real problem and how your product solves it.',
  },
  {
    id: 'unboxing',
    title: 'Unboxing & First Setup',
    budget: '$350–$600',
    timeline: 'Within 2 weeks',
    platforms: ['TikTok', 'YouTube Shorts'],
    description:
      'Crisp unboxing and first-impression clips designed for paid social ads and product launch pages.',
  },
  {
    id: 'demo',
    title: 'SaaS / AI App Walkthrough',
    budget: '$500–$900',
    timeline: 'Within 2 weeks',
    platforms: ['TikTok', 'LinkedIn', 'YouTube Shorts'],
    description:
      'Screen-recording + talking-head walkthrough showing a measurable workflow win in under 60 seconds.',
  },
]

export default function JobTemplatesPage() {
  return (
    <div className="space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to briefs
      </Link>

      <div>
        <p className="section-label">Brief templates</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
          Start with a proven UGC brief
        </h1>
        <p className="mt-1 text-sm text-muted">
          Pick a template to pre-fill deliverables, format, and structure in one click.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {TEMPLATES.map((tpl) => (
          <Card key={tpl.id} hoverable className="flex flex-col justify-between">
            <div>
              <CardHeader
                action={
                  <Badge variant="accent" size="sm">
                    {tpl.budget}
                  </Badge>
                }
              >
                <CardTitle>{tpl.title}</CardTitle>
                <CardDescription>{tpl.timeline}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted">{tpl.description}</p>
                <div className="flex flex-wrap gap-1.5">
                  {tpl.platforms.map((p) => (
                    <Badge key={p} variant="outline" size="sm">
                      {p}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </div>
            <CardFooter className="mt-5">
              <Link href={`/jobs/new?template=${tpl.id}`} className="w-full">
                <Button
                  fullWidth
                  variant="outline"
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Use template
                </Button>
              </Link>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  )
}
