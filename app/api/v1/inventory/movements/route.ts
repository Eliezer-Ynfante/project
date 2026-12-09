import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'
import { limaDateKeyToUtcRange } from '@/lib/format'
import { inventoryMovementSchema } from '@/lib/validations/schemas'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/inventory/movements', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const sp = request.nextUrl.searchParams
    const { page, pageSize, from, to } = parsePagination(sp)
    const productId = sp.get('productId')
    const movementType = sp.get('type')
    const fromDate = sp.get('from')
    const toDate = sp.get('to')

    let query = supabase
      .from('stock_movements')
      .select(
        'id,business_id,product_id,user_id,movement_type,quantity_delta,previous_stock,new_stock,reference_order_id,notes,created_at,product:products(id,name,sku),profile:profiles(id,full_name)',
        { count: 'exact' },
      )
      .eq('business_id', membership.business_id)
      .order('created_at', { ascending: false })
      .range(from, to)

    if (productId) query = query.eq('product_id', productId)
    if (movementType) query = query.eq('movement_type', movementType)
    if (fromDate) query = query.gte('created_at', limaDateKeyToUtcRange(fromDate).startIso)
    if (toDate) query = query.lt('created_at', limaDateKeyToUtcRange(toDate).endIso)

    const { data, error, count } = await query
    if (error) return apiError('DATABASE_ERROR', 'No se pudo consultar movimientos.', 500)

    const total = count ?? 0
    return apiSuccess(data ?? [], 'Movimientos obtenidos correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}

export async function POST(request: NextRequest) {
  return handleApiRoute('/api/v1/inventory/movements', 'POST', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const body = await request.json().catch(() => null)
    const parsed = inventoryMovementSchema.safeParse(body)
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Datos de movimiento inválidos.',
        400,
      )
    }

    const { product_id, movement_type, quantity, notes } = parsed.data
    let delta = quantity
    if (movement_type === 'outbound') {
      if (quantity < 1) {
        return apiError('VALIDATION_ERROR', 'La salida debe ser de al menos 1 unidad.', 400)
      }
      delta = -quantity
    } else if (movement_type === 'inbound') {
      if (quantity < 1) {
        return apiError('VALIDATION_ERROR', 'La entrada debe ser de al menos 1 unidad.', 400)
      }
    } else if (movement_type === 'adjustment') {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', product_id)
        .eq('business_id', membership.business_id)
        .maybeSingle()

      if (!prod) return apiError('NOT_FOUND', 'Producto no encontrado.', 404)
      delta = quantity - prod.stock
      if (delta === 0) {
        return apiError('NO_CHANGE', 'El ajuste debe ser distinto al stock actual.', 400)
      }
    }

    const { data, error } = await supabase.rpc('record_inventory_movement', {
      target_business: membership.business_id,
      target_product: product_id,
      delta,
      kind: movement_type,
      note: notes ?? null,
    })

    if (error) {
      if (error.message.includes('insufficient_stock')) {
        return apiError('INSUFFICIENT_STOCK', 'El movimiento dejaría el stock negativo.', 409)
      }
      if (error.message.includes('product_not_found')) {
        return apiError('NOT_FOUND', 'Producto no encontrado.', 404)
      }
      return apiError('DATABASE_ERROR', 'No se pudo registrar el movimiento.', 500)
    }

    return apiSuccess(data, 'Movimiento de inventario registrado correctamente', 201)
  })
}
