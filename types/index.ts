export type BusinessRole = 'owner' | 'employee'
export type UserRole = BusinessRole | 'customer'

export type OrderStatus = 'pending' | 'prepared' | 'delivered' | 'cancelled'

export type StockMovementType =
  | 'inbound'
  | 'outbound'
  | 'adjustment'
  | 'order_confirmation'
  | 'cancellation_reversal'

export interface Profile {
  id: string
  full_name: string
  phone: string | null
  created_at: string
  updated_at: string
}

export interface Business {
  id: string
  name: string
  slug: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
  currency: string
  timezone: string
  owner_id: string
  created_at: string
  updated_at: string
}

export interface BusinessMember {
  id: string
  business_id: string
  user_id: string
  role: BusinessRole
  is_active: boolean
  created_at: string
  profile?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null
}

export interface Category {
  id: string
  business_id: string
  name: string
  description: string | null
  created_at: string
}

export interface Product {
  id: string
  business_id: string
  category_id: string | null
  name: string
  sku: string
  description: string | null
  price: number
  cost_price: number | null
  stock: number
  min_stock: number
  image_path: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  category?: { id?: string; name: string } | null
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
  created_at: string
}

export interface Order {
  id: string
  business_id: string
  customer_id: string | null
  created_by: string | null
  order_number: string | number | null
  status: OrderStatus
  subtotal: number
  total: number
  customer_name: string
  customer_phone: string
  notes: string | null
  created_at: string
  updated_at: string
  prepared_at: string | null
  delivered_at: string | null
  cancelled_at: string | null
  order_items?: OrderItem[]
}

export interface StockMovement {
  id: string
  business_id: string
  product_id: string
  user_id: string
  movement_type: StockMovementType
  quantity_delta: number
  previous_stock: number
  new_stock: number
  reference_order_id: string | null
  notes: string | null
  created_at: string
  product?: { id: string; name: string; sku: string } | null
  profile?: { id: string; full_name: string } | null
}

export interface DailySalesReport {
  id: string
  business_id: string
  report_date: string
  total_sales: number
  orders_count: number
  delivered_orders_count: number
  generated_at: string
}

export interface BusinessInvitation {
  id: string
  business_id: string
  email: string
  role: BusinessRole
  expires_at: string
  accepted_at: string | null
  created_by: string
  created_at: string
}

export interface ApiSuccessResponse<T> {
  success: true
  data: T
  message: string
  meta?: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export interface ApiErrorResponse {
  success: false
  error: string
  message: string
  details?: unknown
}
