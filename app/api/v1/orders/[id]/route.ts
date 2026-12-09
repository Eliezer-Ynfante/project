import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiRoute('/api/v1/orders/[id]', 'GET', async () => {
    const { id } = await params
    const { supabase, user } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)

    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', id)
      .maybeSingle()

    if (error) return apiError('DATABASE_ERROR', 'No se pudo consultar el pedido.', 500)
    if (!data) return apiError('NOT_FOUND', 'Pedido no encontrado.', 404)

    return apiSuccess(data, 'Pedido obtenido correctamente')
  })
}
