import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
// ...existing code...
const isProtectedRoute = createRouteMatcher(['/workspace(.*)'])
const isProtectedApi = createRouteMatcher(['/api(.*)'])
// Stripe calls this server-to-server, it is verified by signature instead
const isPublicApi = createRouteMatcher(['/api/webhooks(.*)'])

export default clerkMiddleware(async (auth, req) => {
  // Skip Clerk handshake requests to avoid large header/cookie redirects (431)
  const searchParams = (req as any).nextUrl?.searchParams ?? new URL(req.url).searchParams
  if (searchParams.has('__clerk_handshake')) return

  if (isProtectedRoute(req)) await auth.protect()

  if (isProtectedApi(req) && !isPublicApi(req)) {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }
})
// ...existing code...
export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)',
  ],
}