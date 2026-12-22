import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div
      className="min-h-screen bg-canvas text-ink flex flex-col"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Cpath d='M 40 0 L 0 0 0 40' fill='none' stroke='%23e7e5e0' stroke-width='0.75'/%3E%3C/svg%3E")`,
      }}
    >
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <span className="font-display text-xl font-extrabold tracking-tight text-ink">
            Otto
          </span>
          <span className="h-2 w-2 rounded-full bg-accent transition-transform group-hover:scale-125" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-5 py-10 sm:px-6">
        {children}
      </main>
    </div>
  )
}
