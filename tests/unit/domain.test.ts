import { describe, expect, it } from 'vitest'
import { formatDateLima, formatMoney, slugify, toLimaDateKey } from '@/lib/format'
import { productSchema, createOrderSchema } from '@/lib/validations/schemas'
import {
  calculateOrderTotals,
  computeStockAfterMovement,
  isValidOrderTransition,
} from '@/lib/domain/orders'

describe('Validación de productos (Zod)', () => {
  it('acepta un producto válido', () => {
    const result = productSchema.safeParse({
      name: 'Arroz Costeño 1 kg',
      sku: 'AB-001',
      price: 5.2,
      cost_price: 4.1,
      stock: 20,
      min_stock: 5,
      category_id: null,
    })
    expect(result.success).toBe(true)
  })

  it('rechaza precios o stocks negativos', () => {
    const negPrice = productSchema.safeParse({
      name: 'Producto inválido',
      sku: 'ERR-1',
      price: -1,
      stock: 10,
      min_stock: 0,
    })
    const negStock = productSchema.safeParse({
      name: 'Producto inválido',
      sku: 'ERR-2',
      price: 10,
      stock: -3,
      min_stock: 0,
    })
    expect(negPrice.success).toBe(false)
    expect(negStock.success).toBe(false)
  })
})

describe('Cálculo de totales y validación de pedidos', () => {
  it('calcula subtotal y total correctamente sin decimales flotantes sucios', () => {
    const totals = calculateOrderTotals([
      { unitPrice: 5.2, quantity: 3 },
      { unitPrice: 4.3, quantity: 2 },
    ])
    expect(totals.subtotal).toBe(24.2)
    expect(totals.total).toBe(24.2)
  })

  it('rechaza pedidos sin ítems en el esquema Zod', () => {
    const res = createOrderSchema.safeParse({
      business_id: '00000000-0000-4000-8000-000000000001',
      customer_name: 'Ana Torres',
      customer_phone: '999888777',
      items: [],
    })
    expect(res.success).toBe(false)
  })
})

describe('Validación de estados de pedido', () => {
  it('permite transiciones válidas del flujo Pendiente -> Preparado -> Entregado y cancelaciones válidas', () => {
    expect(isValidOrderTransition('pending', 'prepared')).toBe(true)
    expect(isValidOrderTransition('pending', 'cancelled')).toBe(true)
    expect(isValidOrderTransition('prepared', 'delivered')).toBe(true)
    expect(isValidOrderTransition('prepared', 'cancelled')).toBe(true)
  })

  it('bloquea transiciones inválidas', () => {
    expect(isValidOrderTransition('pending', 'delivered')).toBe(false)
    expect(isValidOrderTransition('delivered', 'cancelled')).toBe(false)
    expect(isValidOrderTransition('cancelled', 'prepared')).toBe(false)
  })
})

describe('Reglas de stock', () => {
  it('calcula entradas, salidas y ajustes válidos', () => {
    expect(computeStockAfterMovement(10, 'inbound', 5)).toEqual({ delta: 5, nextStock: 15 })
    expect(computeStockAfterMovement(10, 'outbound', 4)).toEqual({ delta: -4, nextStock: 6 })
    expect(computeStockAfterMovement(10, 'adjustment', 25)).toEqual({ delta: 15, nextStock: 25 })
  })

  it('prohíbe dejar el stock negativo', () => {
    expect(() => computeStockAfterMovement(5, 'outbound', 6)).toThrow('insufficient_stock')
  })
})

describe('Formateo regional (Perú / PEN / America/Lima)', () => {
  it('formatea moneda PEN correctamente', () => {
    expect(formatMoney(25)).toBe('S/ 25.00')
    expect(formatMoney(1234.5)).toContain('1,234.50')
  })

  it('formatea fechas en dd/mm/aaaa y zona horaria America/Lima', () => {
    // 2026-12-10T02:30:00Z corresponde a 2026-12-09 21:30 en Lima (UTC-5)
    expect(toLimaDateKey('2026-12-10T02:30:00.000Z')).toBe('2026-12-09')
    expect(formatDateLima('2026-12-10T02:30:00.000Z')).toBe('09/12/2026')
  })

  it('genera slugs limpios sin tildes', () => {
    expect(slugify('Bodega San José - Trujillo')).toBe('bodega-san-jose-trujillo')
  })
})
