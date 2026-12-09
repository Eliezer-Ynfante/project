import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'
import { orderStatusUpdateSchema } from '@/lib/validations/schemas'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/orders/[id]/status', 'PATCH', async () => {
    const { id } = await params
    const { supabase, user } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)

    const body = await request.json().catch(() => null)
    const parsed = orderStatusUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return apiError('VALIDATION_ERROR', 'Estado de pedido inválido.', 400)
    }

    const { data, error } = await supabase.rpc('update_order_status', {
      target_order: id,
      next_status: parsed.data.status,
    })

    if (error) {
      if (error.message.includes('insufficient_stock')) {
        return apiError(
          'INSUFFICIENT_STOCK',
          'No hay stock suficiente para preparar este pedido.',
          409,
        )
      }
      if (error.message.includes('invalid_status_transition')) {
        return apiError(
          'INVALID_TRANSITION',
          'La transición de estado solicitada no es válida.',
          400,
        )
      }
      if (error.message.includes('forbidden')) {
        return apiError('FORBIDDEN', 'No tienes permiso para cambiar el estado de este pedido.', 403)
      }
      if (error.message.includes('order_not_found')) {
        return apiError('NOT_FOUND', 'Pedido no encontrado.', 404)
      }
      return apiError('DATABASE_ERROR', 'No se pudo actualizar el estado del pedido.', 500)
    }

    return apiSuccess(data, 'Estado del pedido actualizado correctamente')
  })
}
