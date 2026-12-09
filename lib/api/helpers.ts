import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { logger } from '@/lib/logger'
import { ConfigurationError } from '@/lib/env'
import type { ApiErrorResponse, ApiSuccessResponse, BusinessRole } from '@/types'

export function apiSuccess<T>(
  data: T,
  message = 'Operación realizada correctamente',
  status = 200,
  meta?: ApiSuccessResponse<T>['meta'],
) {
  const body: ApiSuccessResponse<T> = {
    success: true,
    data,
    message,
    ...(meta ? { meta } : {}),
  }
  return NextResponse.json(body, { status })
}

export function apiError(
  error: string,
  message: string,
  status = 400,
  details?: unknown,
) {
  const body: ApiErrorResponse = {
    success: false,
    error,
    message,
    ...(details !== undefined ? { details } : {}),
  }
  return NextResponse.json(body, { status })
}

export function parsePagination(searchParams: URLSearchParams) {
  const rawPage = Number(searchParams.get('page') ?? 1)
  const rawSize = Number(searchParams.get('pageSize') ?? 20)
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  const pageSize =
    Number.isInteger(rawSize) && rawSize >= 1 ? Math.min(rawSize, 100) : 20
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1
  return { page, pageSize, from, to }
}

export async function getApiAuthContext() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { supabase, user: null, membership: null }
  }

  const { data: memberships } = await supabase
    .from('business_members')
    .select('id, business_id, user_id, role, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .limit(1)

  const membership = (memberships?.[0] as
    | { id: string; business_id: string; user_id: string; role: BusinessRole; is_active: boolean }
    | undefined) ?? null

  return { supabase, user, membership }
}

export async function handleApiRoute(
  route: string,
  method: string,
  fn: () => Promise<NextResponse>,
): Promise<NextResponse> {
  const startedAt = Date.now()
  try {
    const response = await fn()
    const durationMs = Date.now() - startedAt
    if (response.status >= 500) {
      logger.error('API request failed', { route, method, status: response.status, durationMs })
    } else {
      logger.info('API request completed', { route, method, status: response.status, durationMs })
    }
    return response
  } catch (err) {
    const durationMs = Date.now() - startedAt
    if (err instanceof ConfigurationError) {
      logger.error('Missing configuration', {
        route,
        method,
        status: 503,
        durationMs,
        errorCode: 'CONFIGURATION_ERROR',
      })
      return apiError('CONFIGURATION_ERROR', err.message, 503)
    }

    logger.error('Unhandled API exception', {
      route,
      method,
      status: 500,
      durationMs,
      errorCode: 'INTERNAL_ERROR',
      detail: err instanceof Error ? err.message : 'Unknown error',
    })
    return apiError(
      'INTERNAL_ERROR',
      'Ocurrió un error interno al procesar la solicitud.',
      500,
    )
  }
}
