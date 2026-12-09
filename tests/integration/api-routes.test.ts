import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// Mock de helpers de autenticación para verificar autorización por rol y validación de rutas API
vi.mock('@/lib/api/helpers', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/helpers')>('@/lib/api/helpers')
  return {
    ...actual,
    getApiAuthContext: vi.fn(),
  }
})

import { getApiAuthContext } from '@/lib/api/helpers'
import { POST as createProductPost } from '@/app/api/v1/products/route'
import { POST as createMovementPost } from '@/app/api/v1/inventory/movements/route'
import { POST as createOrderPost } from '@/app/api/v1/orders/route'
import { GET as cronDailySalesGet } from '@/app/api/cron/daily-sales/route'

describe('Pruebas de integración de API REST y autorización por roles', () => {
  it('rechaza creación de productos sin sesión (401)', async () => {
    vi.mocked(getApiAuthContext).mockResolvedValueOnce({
      supabase: {} as never,
      user: null,
      membership: null,
    })

    const req = new NextRequest('http://localhost:3000/api/v1/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Arroz', sku: 'A-1', price: 5 }),
    })
    const res = await createProductPost(req)
    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.success).toBe(false)
  })

  it('impide que un empleado cree productos (403)', async () => {
    vi.mocked(getApiAuthContext).mockResolvedValueOnce({
      supabase: {} as never,
      user: { id: 'u-emp' } as never,
      membership: {
        id: 'm-1',
        business_id: 'b-1',
        user_id: 'u-emp',
        role: 'employee',
        is_active: true,
      },
    })

    const req = new NextRequest('http://localhost:3000/api/v1/products', {
      method: 'POST',
      body: JSON.stringify({ name: 'Arroz', sku: 'A-1', price: 5 }),
    })
    const res = await createProductPost(req)
    expect(res.status).toBe(403)
  })

  it('permite a un propietario crear producto validado y responde 201', async () => {
    const insertSingle = vi.fn().mockResolvedValue({
      data: { id: 'p-1', name: 'Arroz 1kg', sku: 'AB-001', price: 5.5, stock: 0 },
      error: null,
    })
    const mockSupabase = {
      from: vi.fn(() => ({
        insert: vi.fn(() => ({
          select: vi.fn(() => ({ single: insertSingle })),
        })),
      })),
      rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    }

    vi.mocked(getApiAuthContext).mockResolvedValueOnce({
      supabase: mockSupabase as never,
      user: { id: 'u-owner' } as never,
      membership: {
        id: 'm-owner',
        business_id: '00000000-0000-4000-8000-000000000010',
        user_id: 'u-owner',
        role: 'owner',
        is_active: true,
      },
    })

    const req = new NextRequest('http://localhost:3000/api/v1/products', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Arroz 1kg',
        sku: 'AB-001',
        price: 5.5,
        stock: 0,
        min_stock: 5,
      }),
    })
    const res = await createProductPost(req)
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.data.sku).toBe('AB-001')
  })

  it('registra movimiento de inventario mediante RPC atómico', async () => {
    const mockSupabase = {
      rpc: vi.fn().mockResolvedValue({
        data: { id: 'mov-1', movement_type: 'inbound', quantity_delta: 10 },
        error: null,
      }),
    }

    vi.mocked(getApiAuthContext).mockResolvedValueOnce({
      supabase: mockSupabase as never,
      user: { id: 'u-emp' } as never,
      membership: {
        id: 'm-emp',
        business_id: '00000000-0000-4000-8000-000000000010',
        user_id: 'u-emp',
        role: 'employee',
        is_active: true,
      },
    })

    const req = new NextRequest('http://localhost:3000/api/v1/inventory/movements', {
      method: 'POST',
      body: JSON.stringify({
        product_id: '00000000-0000-4000-8000-000000000020',
        movement_type: 'inbound',
        quantity: 10,
        notes: 'Reposición semanal',
      }),
    })
    const res = await createMovementPost(req)
    expect(res.status).toBe(201)
    expect(mockSupabase.rpc).toHaveBeenCalledWith('record_inventory_movement', {
      target_business: '00000000-0000-4000-8000-000000000010',
      target_product: '00000000-0000-4000-8000-000000000020',
      delta: 10,
      kind: 'inbound',
      note: 'Reposición semanal',
    })
  })

  it('crea pedido invocando RPC transaccional create_order', async () => {
    const mockSupabase = {
      rpc: vi.fn().mockResolvedValue({ data: 'ord-1', error: null }),
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: { id: 'ord-1', order_number: 'CB-00001', status: 'pending', total: 11 },
              error: null,
            }),
          })),
        })),
      })),
    }

    vi.mocked(getApiAuthContext).mockResolvedValueOnce({
      supabase: mockSupabase as never,
      user: { id: 'u-cust' } as never,
      membership: null,
    })

    const req = new NextRequest('http://localhost:3000/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify({
        business_id: '00000000-0000-4000-8000-000000000010',
        customer_name: 'Cliente Demo',
        customer_phone: '999111222',
        items: [{ product_id: '00000000-0000-4000-8000-000000000020', quantity: 2 }],
      }),
    })
    const res = await createOrderPost(req)
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.success).toBe(true)
    expect(json.data.status).toBe('pending')
  })

  it('protege el endpoint cron con CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'test-cron-secret'
    const req = new NextRequest('http://localhost:3000/api/cron/daily-sales', {
      headers: { authorization: 'Bearer wrong-secret' },
    })
    const res = await cronDailySalesGet(req)
    expect(res.status).toBe(401)
  })
})
