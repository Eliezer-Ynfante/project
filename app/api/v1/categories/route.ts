import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'
import { categorySchema } from '@/lib/validations/schemas'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/categories', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'No perteneces a ningún negocio.', 403)

    const { page, pageSize, from, to } = parsePagination(request.nextUrl.searchParams)
    const { data, error, count } = await supabase
      .from('categories')
      .select('id,business_id,name,description,created_at', { count: 'exact' })
      .eq('business_id', membership.business_id)
      .order('name')
      .range(from, to)

    if (error) return apiError('DATABASE_ERROR', 'No se pudieron consultar categorías.', 500)

    const total = count ?? 0
    return apiSuccess(data ?? [], 'Categorías obtenidas correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}

export async function POST(request: NextRequest) {
  return handleApiRoute('/api/v1/categories', 'POST', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede crear categorías.', 403)
    }

    const body = await request.json().catch(() => null)
    const parsed = categorySchema.safeParse(body)
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Datos de categoría inválidos.',
        400,
      )
    }

    const { data, error } = await supabase
      .from('categories')
      .insert({
        business_id: membership.business_id,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return apiError('DUPLICATE_CATEGORY', 'Ya existe una categoría con ese nombre.', 409)
      }
      return apiError('DATABASE_ERROR', 'No se pudo crear la categoría.', 500)
    }

    return apiSuccess(data, 'Categoría creada correctamente', 201)
  })
}
