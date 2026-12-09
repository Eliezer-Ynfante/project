import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'
import { productUpdateSchema } from '@/lib/validations/schemas'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/products/[id]', 'GET', async () => {
    const { id } = await params
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const { data, error } = await supabase
      .from('products')
      .select('*, category:categories(id,name)')
      .eq('id', id)
      .eq('business_id', membership.business_id)
      .maybeSingle()

    if (error) return apiError('DATABASE_ERROR', 'Error al consultar producto.', 500)
    if (!data) return apiError('NOT_FOUND', 'Producto no encontrado.', 404)

    return apiSuccess(data, 'Producto obtenido correctamente')
  })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/products/[id]', 'PATCH', async () => {
    const { id } = await params
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede editar productos.', 403)
    }

    const body = await request.json().catch(() => null)
    const parsed = productUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Datos inválidos.',
        400,
        parsed.error.flatten(),
      )
    }

    const { data, error } = await supabase
      .from('products')
      .update(parsed.data)
      .eq('id', id)
      .eq('business_id', membership.business_id)
      .select()
      .maybeSingle()

    if (error) {
      if (error.code === '23505') {
        return apiError('DUPLICATE_SKU', 'Ya existe un producto con ese SKU.', 409)
      }
      return apiError('DATABASE_ERROR', 'No se pudo actualizar el producto.', 500)
    }
    if (!data) return apiError('NOT_FOUND', 'Producto no encontrado.', 404)

    return apiSuccess(data, 'Producto actualizado correctamente')
  })
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/products/[id]', 'DELETE', async () => {
    const { id } = await params
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede eliminar productos.', 403)
    }

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
      .eq('business_id', membership.business_id)

    if (error) {
      if (error.message.includes('product_has_historical_orders') || error.code === '23503') {
        return apiError(
          'PRODUCT_HAS_ORDERS',
          'No se puede eliminar un producto con pedidos históricos asociados. Puedes desactivarlo.',
          409,
        )
      }
      return apiError('DATABASE_ERROR', 'No se pudo eliminar el producto.', 500)
    }

    return apiSuccess({ id }, 'Producto eliminado correctamente')
  })
}
