'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { Button } from '@/components/ui'

export default function HomeAuthCtas() {
  const { data: session, isPending } = useSession()

  if (isPending) {
    return (
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-16 rounded-xl bg-border/60 animate-pulse hidden sm:block" />
        <div className="h-9 w-28 rounded-xl bg-border/60 animate-pulse" />
      </div>
    )
  }

  if (session?.user) {
    return (
      <div className="flex items-center gap-2.5">
        <Link href="/dashboard" className="hidden sm:inline-flex">
          <Button variant="ghost" size="sm">
            Dashboard
          </Button>
        </Link>
        <Link href="/jobs">
          <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
            Open App
          </Button>
        </Link>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link href="/login" className="hidden sm:inline-flex">
        <Button variant="ghost" size="sm">
          Sign in
        </Button>
      </Link>
      <Link href="/signup">
        <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
          Get started
        </Button>
      </Link>
    </div>
  )
}
