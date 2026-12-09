import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'
import { categorySchema } from '@/lib/validations/schemas'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/categories/[id]', 'PATCH', async () => {
    const { id } = await params
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede editar categorías.', 403)
    }

    const body = await request.json().catch(() => null)
    const parsed = categorySchema.partial().safeParse(body)
    if (!parsed.success) {
      return apiError('VALIDATION_ERROR', 'Datos de categoría inválidos.', 400)
    }

    const { data, error } = await supabase
      .from('categories')
      .update(parsed.data)
      .eq('id', id)
      .eq('business_id', membership.business_id)
      .select()
      .maybeSingle()

    if (error) {
      if (error.code === '23505') {
        return apiError('DUPLICATE_CATEGORY', 'Ya existe una categoría con ese nombre.', 409)
      }
      return apiError('DATABASE_ERROR', 'No se pudo actualizar la categoría.', 500)
    }
    if (!data) return apiError('NOT_FOUND', 'Categoría no encontrada.', 404)

    return apiSuccess(data, 'Categoría actualizada correctamente')
  })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/categories/[id]', 'DELETE', async () => {
    const { id } = await params
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede eliminar categorías.', 403)
    }

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id)
      .eq('business_id', membership.business_id)

    if (error) return apiError('DATABASE_ERROR', 'No se pudo eliminar la categoría.', 500)
    return apiSuccess({ id }, 'Categoría eliminada correctamente')
  })
}
