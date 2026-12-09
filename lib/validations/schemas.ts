import { z } from 'zod'

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024 // 2 MB

export const loginSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(254),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').max(72),
})

export const registerSchema = loginSchema.extend({
  fullName: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(100, 'El nombre no puede superar 100 caracteres.'),
  phone: z.string().trim().max(32).optional().or(z.literal('')),
  accountType: z.enum(['owner', 'customer']).default('owner'),
})

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(120),
  phone: z.string().trim().max(32).nullable().optional(),
})

export const businessSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(120),
  description: z.string().trim().max(500).nullable().optional(),
  address: z.string().trim().max(240).nullable().optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  email: z
    .string()
    .trim()
    .email('Correo de contacto inválido.')
    .max(254)
    .nullable()
    .optional()
    .or(z.literal('')),
})

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Nombre requerido.').max(80),
  description: z.string().trim().max(300).nullable().optional(),
})

export const productSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(160),
  sku: z.string().trim().min(1, 'El SKU es obligatorio.').max(64),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.number().finite().min(0, 'El precio no puede ser negativo.').max(1000000),
  cost_price: z
    .number()
    .finite()
    .min(0, 'El costo no puede ser negativo.')
    .max(1000000)
    .nullable()
    .optional(),
  stock: z.number().int().min(0, 'El stock no puede ser negativo.').max(1000000).default(0),
  min_stock: z.number().int().min(0, 'El stock mínimo no puede ser negativo.').max(100000).default(0),
  category_id: z.string().uuid('Categoría inválida.').nullable().optional(),
  image_path: z.string().trim().max(500).nullable().optional(),
  is_active: z.boolean().optional(),
})

export const productUpdateSchema = productSchema.partial().omit({ stock: true })

export const inventoryMovementSchema = z.object({
  product_id: z.string().uuid('Producto inválido.'),
  movement_type: z.enum(['inbound', 'outbound', 'adjustment']),
  quantity: z.number().int('Debe ser un número entero.').min(0).max(100000),
  notes: z.string().trim().max(500).nullable().optional(),
})

export const orderItemInputSchema = z.object({
  product_id: z.string().uuid('Producto inválido.'),
  quantity: z.number().int('Cantidad inválida.').min(1, 'Mínimo 1 unidad.').max(1000),
})

export const createOrderSchema = z.object({
  business_id: z.string().uuid('Negocio inválido.'),
  customer_name: z.string().trim().min(2, 'Ingresa el nombre del cliente.').max(120),
  customer_phone: z.string().trim().min(6, 'Ingresa un teléfono válido.').max(32),
  notes: z.string().trim().max(1000).nullable().optional(),
  items: z.array(orderItemInputSchema).min(1, 'Agrega al menos un producto al pedido.').max(100),
})

export const orderStatusUpdateSchema = z.object({
  status: z.enum(['prepared', 'delivered', 'cancelled']),
})

export const invitationSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(254),
  role: z.enum(['employee']).default('employee'),
})
