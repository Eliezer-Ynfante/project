import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'
import { createOrderSchema } from '@/lib/validations/schemas'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/orders', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)

    const sp = request.nextUrl.searchParams
    const { page, pageSize, from, to } = parsePagination(sp)
    const status = sp.get('status')
    const search = sp.get('search')?.trim()

    let query = supabase
      .from('orders')
      .select(
        'id,business_id,customer_id,order_number,status,subtotal,total,customer_name,customer_phone,notes,created_at,prepared_at,delivered_at,cancelled_at,order_items(id,product_id,product_name,quantity,unit_price,subtotal)',
        { count: 'exact' },
      )
      .order('created_at', { ascending: false })
      .range(from, to)

    if (membership) {
      query = query.eq('business_id', membership.business_id)
    } else {
      query = query.eq('customer_id', user.id)
    }

    if (status && ['pending', 'prepared', 'delivered', 'cancelled'].includes(status)) {
      query = query.eq('status', status)
    }
    if (search) {
      query = query.or(`order_number.ilike.%${search}%,customer_name.ilike.%${search}%`)
    }

    const { data, error, count } = await query
    if (error) return apiError('DATABASE_ERROR', 'No se pudieron consultar pedidos.', 500)

    const total = count ?? 0
    return apiSuccess(data ?? [], 'Pedidos obtenidos correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}

export async function POST(request: NextRequest) {
  return handleApiRoute('/api/v1/orders', 'POST', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión para realizar un pedido.', 401)

    const body = await request.json().catch(() => null)
    const parsed = createOrderSchema.safeParse({
      ...body,
      business_id: body?.business_id ?? membership?.business_id,
    })

    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Datos del pedido inválidos.',
        400,
        parsed.error.flatten(),
      )
    }

    // Agregar cantidades repetidas para evitar duplicados de línea
    const aggregated = new Map<string, number>()
    for (const item of parsed.data.items) {
      aggregated.set(item.product_id, (aggregated.get(item.product_id) ?? 0) + item.quantity)
    }
    const requestedItems = Array.from(aggregated, ([product_id, quantity]) => ({
      product_id,
      quantity,
    }))

    const { data: orderId, error: rpcError } = await supabase.rpc('create_order', {
      target_business: parsed.data.business_id,
      buyer_name: parsed.data.customer_name,
      buyer_phone: parsed.data.customer_phone,
      buyer_notes: parsed.data.notes ?? null,
      requested_items: requestedItems,
    })

    if (rpcError) {
      if (rpcError.message.includes('insufficient_stock')) {
        return apiError(
          'INSUFFICIENT_STOCK',
          'Uno o más productos no tienen stock suficiente.',
          409,
        )
      }
      if (rpcError.message.includes('product_unavailable')) {
        return apiError(
          'PRODUCT_UNAVAILABLE',
          'Uno o más productos ya no están disponibles.',
          400,
        )
      }
      return apiError('ORDER_CREATE_FAILED', 'No se pudo registrar el pedido.', 400)
    }

    const { data: created } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', orderId)
      .single()

    return apiSuccess(created ?? { id: orderId }, 'Pedido creado correctamente', 201)
  })
}
