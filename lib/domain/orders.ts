import type { OrderStatus } from '@/types'

export interface OrderLineCalcInput {
  unitPrice: number
  quantity: number
}

export function calculateOrderTotals(items: OrderLineCalcInput[]): {
  subtotal: number
  total: number
} {
  const subtotal = items.reduce((acc, item) => {
    if (item.unitPrice < 0 || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error('Ítem de pedido inválido para el cálculo.')
    }
    return acc + Math.round(item.unitPrice * item.quantity * 100) / 100
  }, 0)

  const rounded = Math.round(subtotal * 100) / 100
  return { subtotal: rounded, total: rounded }
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['prepared', 'cancelled'],
  prepared: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

export function isValidOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to)
}

export function computeStockAfterMovement(
  currentStock: number,
  type: 'inbound' | 'outbound' | 'adjustment',
  quantity: number,
): { delta: number; nextStock: number } {
  if (!Number.isInteger(currentStock) || currentStock < 0) {
    throw new Error('Stock actual inválido.')
  }
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error('Cantidad inválida.')
  }

  let delta = 0
  if (type === 'inbound') {
    if (quantity < 1) throw new Error('La entrada debe ser al menos 1.')
    delta = quantity
  } else if (type === 'outbound') {
    if (quantity < 1) throw new Error('La salida debe ser al menos 1.')
    delta = -quantity
  } else {
    delta = quantity - currentStock
    if (delta === 0) throw new Error('El ajuste debe modificar el stock actual.')
  }

  const nextStock = currentStock + delta
  if (nextStock < 0) {
    throw new Error('insufficient_stock')
  }

  return { delta, nextStock }
}
