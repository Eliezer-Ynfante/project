'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Archive,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Store,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { OverviewPanel } from '@/components/dashboard/overview-panel'
import { ProductsPanel } from '@/components/products/products-panel'
import { CategoriesPanel } from '@/components/dashboard/categories-panel'
import { InventoryPanel } from '@/components/inventory/inventory-panel'
import { OrdersPanel } from '@/components/dashboard/orders-panel'
import { CustomersPanel } from '@/components/dashboard/customers-panel'
import { ReportsPanel } from '@/components/reports/reports-panel'
import { UsersPanel } from '@/components/dashboard/users-panel'
import { SettingsPanel } from '@/components/dashboard/settings-panel'
import { ProfileForm } from '@/components/profile/profile-form'
import type {
  Business,
  BusinessInvitation,
  BusinessMember,
  BusinessRole,
  Category,
  DailySalesReport,
  Order,
  Product,
  StockMovement,
} from '@/types'

const NAV_ITEMS = [
  { id: 'overview', label: 'Resumen', icon: LayoutDashboard, href: '/dashboard', ownerOnly: false },
  { id: 'products', label: 'Productos', icon: Package, href: '/dashboard/products', ownerOnly: false },
  { id: 'categories', label: 'Categorías', icon: FolderKanban, href: '/dashboard/categories', ownerOnly: false },
  { id: 'inventory', label: 'Inventario', icon: Archive, href: '/dashboard/inventory', ownerOnly: false },
  { id: 'orders', label: 'Pedidos', icon: ClipboardList, href: '/dashboard/orders', ownerOnly: false },
  { id: 'customers', label: 'Clientes', icon: Users, href: '/dashboard/customers', ownerOnly: false },
  { id: 'reports', label: 'Reportes', icon: BarChart3, href: '/dashboard/reports', ownerOnly: false },
  { id: 'users', label: 'Empleados', icon: UserCheck, href: '/dashboard/users', ownerOnly: true },
  { id: 'settings', label: 'Configuración', icon: Settings, href: '/dashboard/settings', ownerOnly: true },
  { id: 'profile', label: 'Mi perfil', icon: UserCog, href: '/dashboard/profile', ownerOnly: false },
] as const

export function CloudDashboard({
  business,
  role,
  userId,
  userEmail,
  userName,
  userPhone,
  initialProducts,
  initialCategories,
  initialOrders,
  initialMovements,
  initialDailyReports,
  initialMembers,
  initialInvitations,
  section,
}: {
  business: Business
  role: BusinessRole
  userId: string
  userEmail: string | null
  userName: string
  userPhone: string | null
  initialProducts: Product[]
  initialCategories: Category[]
  initialOrders: Order[]
  initialMovements: StockMovement[]
  initialDailyReports: DailySalesReport[]
  initialMembers: BusinessMember[]
  initialInvitations: BusinessInvitation[]
  section: string
}) {
  const router = useRouter()
  const [products, setProducts] = useState(initialProducts)
  const [categories, setCategories] = useState(initialCategories)
  const [orders, setOrders] = useState(initialOrders)
  const [movements, setMovements] = useState(initialMovements)
  const [showProductForm, setShowProductForm] = useState(false)
  const [showCategoryForm, setShowCategoryForm] = useState(false)

  const isOwner = role === 'owner'
  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner)
  const activeSection = visibleNav.some((item) => item.id === section) ? section : 'overview'
  const lowStockCount = products.filter((p) => p.is_active && p.stock <= p.min_stock).length

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  const activeItem = visibleNav.find((item) => item.id === activeSection)

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">
            <Boxes size={19} />
          </span>
          <span>cloudbodega</span>
        </Link>

        <div className="business-switcher">
          <span className="business-avatar">
            <Store size={17} />
          </span>
          <span className="business-meta">
            <strong>{business.name}</strong>
            <small>{isOwner ? 'Propietario' : 'Empleado'}</small>
          </span>
          <ChevronDown size={15} />
        </div>

        <p className="nav-heading">ESPACIO DE TRABAJO</p>
        <nav className="primary-nav" aria-label="Navegación principal">
          {visibleNav.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`nav-link ${activeSection === item.id ? 'nav-link-active' : ''}`}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.id === 'inventory' && lowStockCount > 0 && (
                <span className="nav-count">{lowStockCount}</span>
              )}
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <Link
            href={`/catalog/${business.slug}`}
            target="_blank"
            className="sidebar-help hover:bg-neutral-50"
          >
            <span className="help-icon">
              <ExternalLink size={16} />
            </span>
            <div>
              <strong>Catálogo público</strong>
              <small>/catalog/{business.slug}</small>
            </div>
          </Link>

          <div className="profile-row">
            <div className="user-avatar">{userName.slice(0, 1).toUpperCase()}</div>
            <div className="profile-meta">
              <strong>{userName}</strong>
              <small>{isOwner ? 'Propietario' : 'Empleado'}</small>
            </div>
            <button
              className="icon-button"
              onClick={signOut}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark">
              <Boxes size={18} />
            </span>
            cloudbodega
          </div>
          <div className="breadcrumbs">
            <span>{business.name}</span>
            <span>/</span>
            <strong>{activeItem?.label ?? 'Resumen'}</strong>
          </div>
          <div className="topbar-right">
            <span className="secure-tag">
              <ShieldCheck size={15} /> Datos aislados con RLS
            </span>
            <Link
              href="/dashboard/profile"
              className="avatar-small"
              aria-label={`Perfil de ${userName}`}
            >
              {userName.slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {new Intl.DateTimeFormat('es-PE', {
                  timeZone: 'America/Lima',
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                }).format(new Date())}
              </p>
              <h1>
                {activeSection === 'overview'
                  ? `Buen día, ${userName.split(' ')[0]}`
                  : activeItem?.label}
              </h1>
              <p className="page-subtitle">
                {activeSection === 'overview'
                  ? `Resumen operativo en vivo de ${business.name}.`
                  : `Gestión de ${(activeItem?.label ?? '').toLowerCase()} en ${business.name}.`}
              </p>
            </div>

            <div className="heading-actions">
              <span className="today-chip">
                <span className="live-dot" /> America/Lima
              </span>
              {isOwner && activeSection === 'products' && (
                <button
                  className="button button-primary"
                  onClick={() => setShowProductForm((v) => !v)}
                >
                  <Plus size={17} /> Nuevo producto
                </button>
              )}
              {isOwner && activeSection === 'categories' && (
                <button
                  className="button button-primary"
                  onClick={() => setShowCategoryForm((v) => !v)}
                >
                  <Plus size={17} /> Nueva categoría
                </button>
              )}
            </div>
          </div>

          {activeSection === 'overview' && (
            <OverviewPanel products={products} orders={orders} movements={movements} />
          )}

          {activeSection === 'products' && (
            <ProductsPanel
              businessId={business.id}
              isOwner={isOwner}
              initialProducts={products}
              categories={categories}
              showForm={showProductForm}
              onToggleForm={setShowProductForm}
              onProductsChange={setProducts}
            />
          )}

          {activeSection === 'categories' && (
            <CategoriesPanel
              businessId={business.id}
              isOwner={isOwner}
              initialCategories={categories}
              products={products}
              showForm={showCategoryForm}
              onToggleForm={setShowCategoryForm}
              onCategoriesChange={setCategories}
            />
          )}

          {activeSection === 'inventory' && (
            <InventoryPanel
              businessId={business.id}
              products={products}
              initialMovements={movements}
              onProductsChange={setProducts}
              onMovementsChange={setMovements}
            />
          )}

          {activeSection === 'orders' && (
            <OrdersPanel
              businessId={business.id}
              products={products}
              initialOrders={orders}
              onOrdersChange={setOrders}
            />
          )}

          {activeSection === 'customers' && <CustomersPanel orders={orders} />}

          {activeSection === 'reports' && (
            <ReportsPanel
              businessId={business.id}
              orders={orders}
              initialDailyReports={initialDailyReports}
            />
          )}

          {activeSection === 'users' && isOwner && (
            <UsersPanel
              businessId={business.id}
              currentUserId={userId}
              initialMembers={initialMembers}
              initialInvitations={initialInvitations}
            />
          )}

          {activeSection === 'settings' && isOwner && <SettingsPanel business={business} />}

          {activeSection === 'profile' && (
            <ProfileForm
              userId={userId}
              email={userEmail}
              roleLabel={isOwner ? 'Propietario' : 'Empleado'}
              initialFullName={userName}
              initialPhone={userPhone}
            />
          )}

          <footer className="page-footer">
            <span>
              <ShieldCheck size={14} /> Control de acceso activo mediante Supabase RLS
            </span>
            <span>Moneda: S/ PEN · Zona horaria: America/Lima</span>
          </footer>
        </div>
      </main>
    </div>
  )
}
