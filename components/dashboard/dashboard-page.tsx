import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'
import { getSessionContext } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { BusinessSetupForm } from '@/components/dashboard/business-setup-form'
import { CloudDashboard } from '@/components/dashboard/cloud-dashboard'
import type {
  BusinessInvitation,
  BusinessMember,
  Category,
  DailySalesReport,
  Order,
  Product,
  StockMovement,
} from '@/types'

const OWNER_ONLY_SECTIONS = new Set(['users', 'settings'])

export async function DashboardPage({ section = 'overview' }: { section?: string }) {
  const session = await getSessionContext()
  if (!session) redirect('/login')

  if (!session.membership || !session.business) {
    if (session.user.accountType === 'customer') {
      redirect('/my-orders')
    }
    return (
      <BusinessSetupForm
        name={session.profile?.full_name || session.user.email || 'Propietario'}
      />
    )
  }

  const business = session.business
  const role = session.membership.role
  const isOwner = role === 'owner'

  if (!isOwner && OWNER_ONLY_SECTIONS.has(section)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
          <ShieldAlert size={24} />
        </div>
        <h1 className="text-xl font-semibold">Acceso restringido</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Esta sección es exclusiva para el propietario del negocio.
        </p>
        <Link href="/dashboard" className="button button-primary button-small mt-5">
          Volver al resumen
        </Link>
      </main>
    )
  }

  const supabase = await createClient()
  const [
    { data: products },
    { data: categories },
    { data: orders },
    { data: movements },
    { data: dailyReports },
  ] = await Promise.all([
    supabase
      .from('products')
      .select(
        'id,business_id,category_id,name,sku,description,price,cost_price,stock,min_stock,image_path,is_active,created_at,updated_at,category:categories(name)',
      )
      .eq('business_id', business.id)
      .order('name')
      .limit(200),
    supabase
      .from('categories')
      .select('id,business_id,name,description,created_at')
      .eq('business_id', business.id)
      .order('name'),
    supabase
      .from('orders')
      .select(
        'id,business_id,customer_id,created_by,order_number,status,subtotal,total,customer_name,customer_phone,notes,created_at,updated_at,prepared_at,delivered_at,cancelled_at,order_items(id,order_id,product_id,product_name,quantity,unit_price,subtotal,created_at)',
      )
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('stock_movements')
      .select(
        'id,business_id,product_id,user_id,movement_type,quantity_delta,previous_stock,new_stock,reference_order_id,notes,created_at,product:products(id,name,sku),profile:profiles(id,full_name)',
      )
      .eq('business_id', business.id)
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('daily_sales_reports')
      .select('id,business_id,report_date,total_sales,orders_count,delivered_orders_count,generated_at')
      .eq('business_id', business.id)
      .order('report_date', { ascending: false })
      .limit(60),
  ])

  let members: BusinessMember[] = []
  let invitations: BusinessInvitation[] = []

  if (isOwner && section === 'users') {
    const [{ data: memberRows }, { data: inviteRows }] = await Promise.all([
      supabase
        .from('business_members')
        .select('id,business_id,user_id,role,is_active,created_at,profile:profiles(id,full_name,phone)')
        .eq('business_id', business.id)
        .order('created_at'),
      supabase
        .from('business_invitations')
        .select('id,business_id,email,role,expires_at,accepted_at,created_by,created_at')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false }),
    ])

    members = (memberRows ?? []).map((m) => ({
      ...m,
      profile: Array.isArray(m.profile) ? (m.profile[0] ?? null) : m.profile,
    })) as unknown as BusinessMember[]
    invitations = (inviteRows ?? []) as BusinessInvitation[]
  }

  const normalizedProducts = (products ?? []).map((product) => ({
    ...product,
    category: Array.isArray(product.category) ? (product.category[0] ?? null) : product.category,
  })) as unknown as Product[]

  const normalizedMovements = (movements ?? []).map((mov) => ({
    ...mov,
    product: Array.isArray(mov.product) ? (mov.product[0] ?? null) : mov.product,
    profile: Array.isArray(mov.profile) ? (mov.profile[0] ?? null) : mov.profile,
  })) as unknown as StockMovement[]

  return (
    <CloudDashboard
      business={business}
      role={role}
      userId={session.user.id}
      userEmail={session.user.email}
      userName={session.profile?.full_name || session.user.email || 'Usuario'}
      userPhone={session.profile?.phone ?? null}
      initialProducts={normalizedProducts}
      initialCategories={(categories ?? []) as Category[]}
      initialOrders={(orders ?? []) as unknown as Order[]}
      initialMovements={normalizedMovements}
      initialDailyReports={(dailyReports ?? []) as DailySalesReport[]}
      initialMembers={members}
      initialInvitations={invitations}
      section={section}
    />
  )
}
