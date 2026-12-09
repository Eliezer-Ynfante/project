import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { hasPublicSupabaseEnv, getPublicSupabaseEnv } from '@/lib/env'

const AUTH_PAGES = ['/login', '/register', '/forgot-password']
const PROTECTED_PREFIXES = ['/dashboard', '/my-orders', '/checkout', '/profile']

export async function updateSession(request: NextRequest) {
  if (!hasPublicSupabaseEnv()) {
    return NextResponse.next({ request })
  }

  const { url, publishableKey } = getPublicSupabaseEnv()
  let response = NextResponse.next({ request })

  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        )
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )

  if (isProtected && !user) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', pathname + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  if (user && AUTH_PAGES.includes(pathname)) {
    const nextParam = request.nextUrl.searchParams.get('next')
    const safeNext =
      nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')
        ? nextParam
        : '/dashboard'
    return NextResponse.redirect(new URL(safeNext, request.url))
  }

  return response
}
