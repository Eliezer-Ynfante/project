import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'
import { productSchema } from '@/lib/validations/schemas'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/products', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'No perteneces a ningún negocio.', 403)

    const sp = request.nextUrl.searchParams
    const { page, pageSize, from, to } = parsePagination(sp)
    const search = sp.get('search')?.trim()
    const categoryId = sp.get('categoryId')?.trim()
    const active = sp.get('active')

    let query = supabase
      .from('products')
      .select(
        'id,business_id,category_id,name,sku,description,price,cost_price,stock,min_stock,image_path,is_active,created_at,updated_at,category:categories(id,name)',
        { count: 'exact' },
      )
      .eq('business_id', membership.business_id)
      .order('name')
      .range(from, to)

    if (search) {
      query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`)
    }
    if (categoryId) {
      query = query.eq('category_id', categoryId)
    }
    if (active === 'true') {
      query = query.eq('is_active', true)
    } else if (active === 'false') {
      query = query.eq('is_active', false)
    }

    const { data, error, count } = await query
    if (error) {
      return apiError('DATABASE_ERROR', 'No se pudieron consultar los productos.', 500)
    }

    const total = count ?? 0
    return apiSuccess(data ?? [], 'Productos obtenidos correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}

export async function POST(request: NextRequest) {
  return handleApiRoute('/api/v1/products', 'POST', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership || membership.role !== 'owner') {
      return apiError('FORBIDDEN', 'Solo el propietario puede crear productos.', 403)
    }

    const body = await request.json().catch(() => null)
    const parsed = productSchema.safeParse(body)
    if (!parsed.success) {
      return apiError(
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Datos de producto inválidos.',
        400,
        parsed.error.flatten(),
      )
    }

    const initialStock = parsed.data.stock ?? 0
    const { data, error } = await supabase
      .from('products')
      .insert({
        business_id: membership.business_id,
        category_id: parsed.data.category_id ?? null,
        name: parsed.data.name,
        sku: parsed.data.sku,
        description: parsed.data.description ?? null,
        price: parsed.data.price,
        cost_price: parsed.data.cost_price ?? null,
        stock: 0,
        min_stock: parsed.data.min_stock ?? 0,
        image_path: parsed.data.image_path ?? null,
        is_active: parsed.data.is_active ?? true,
      })
      .select()
      .single()

    if (error) {
      if (error.code === '23505') {
        return apiError('DUPLICATE_SKU', 'Ya existe un producto con ese SKU en tu negocio.', 409)
      }
      return apiError('DATABASE_ERROR', 'No se pudo crear el producto.', 500)
    }

    if (initialStock > 0) {
      await supabase.rpc('record_inventory_movement', {
        target_business: membership.business_id,
        target_product: data.id,
        delta: initialStock,
        kind: 'inbound',
        note: 'Stock inicial vía API',
      })
      data.stock = initialStock
    }

    return apiSuccess(data, 'Producto creado correctamente', 201)
  })
}
