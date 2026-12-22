import { NextRequest, NextResponse } from 'next/server'
import { getPublicCreatorPortfolioByHandle } from '@/lib/public-creator-portfolio'
import { isReservedHandle, normalizeHandleInput } from '@/lib/reserved-handles'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ handle: string }> }

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { handle } = await context.params
    const normalizedHandle = normalizeHandleInput(handle)

    if (!normalizedHandle) {
      return NextResponse.json({ error: 'Invalid handle.' }, { status: 400 })
    }

    if (isReservedHandle(normalizedHandle)) {
      return NextResponse.json({ error: 'That handle is reserved.' }, { status: 409 })
    }

    const portfolio = await getPublicCreatorPortfolioByHandle(normalizedHandle)

    if (!portfolio) {
      return NextResponse.json({ available: true }, { status: 404 })
    }

    return NextResponse.json({ available: false, userId: portfolio.userId })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Could not check handle availability.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
