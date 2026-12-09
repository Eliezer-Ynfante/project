'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Boxes,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  ShoppingCart,
  Store,
  Trash2,
} from 'lucide-react'
import { formatMoney } from '@/lib/format'

export interface PublicCatalogProduct {
  id: string
  category_id: string | null
  name: string
  description: string | null
  price: number
  image_path: string | null
  in_stock: boolean
}

export interface PublicCatalogBusiness {
  id: string
  name: string
  slug: string
  description: string | null
  address: string | null
  phone: string | null
  email: string | null
}

export interface CartEntry {
  productId: string
  name: string
  price: number
  quantity: number
}

export function PublicCatalog({
  business,
  categories,
  products,
  isAuthenticated,
}: {
  business: PublicCatalogBusiness
  categories: { id: string; name: string }[]
  products: PublicCatalogProduct[]
  isAuthenticated: boolean
}) {
  const router = useRouter()
  const storageKey = `cloudbodega_cart_${business.slug}`
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [cart, setCart] = useState<CartEntry[]>([])

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setCart(parsed)
      }
    } catch {
      // Ignore storage errors
    }
  }, [storageKey])

  function updateCart(next: CartEntry[]) {
    setCart(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Ignore storage errors
    }
  }

  function addToCart(product: PublicCatalogProduct) {
    if (!product.in_stock) return
    const existing = cart.find((item) => item.productId === product.id)
    if (existing) {
      updateCart(
        cart.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(1000, item.quantity + 1) }
            : item,
        ),
      )
    } else {
      updateCart([
        ...cart,
        { productId: product.id, name: product.name, price: Number(product.price), quantity: 1 },
      ])
    }
  }

  function changeQty(productId: string, delta: number) {
    const next = cart
      .map((item) =>
        item.productId === productId ? { ...item, quantity: item.quantity + delta } : item,
      )
      .filter((item) => item.quantity > 0)
    updateCart(next)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
  const getImageUrl = (path: string | null) => {
    if (!path) return null
    if (path.startsWith('http')) return path
    return `${supabaseUrl}/storage/v1/object/public/product-images/${path}`
  }

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'all' || p.category_id === categoryFilter
      const matchesQuery =
        !query.trim() || p.name.toLowerCase().includes(query.trim().toLowerCase())
      return matchesCat && matchesQuery
    })
  }, [products, categoryFilter, query])

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  function proceedToCheckout() {
    const target = `/checkout?business=${encodeURIComponent(business.slug)}`
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(target)}`)
      return
    }
    router.push(target)
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link href="/" className="brand">
            <span className="brand-mark">
              <Boxes size={18} />
            </span>
            <span>cloudbodega</span>
          </Link>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link href="/my-orders" className="button button-quiet button-small">
                Mis pedidos
              </Link>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(`/catalog/${business.slug}`)}`}
                className="button button-quiet button-small"
              >
                Iniciar sesión
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-white p-6">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#eef4f1] text-[#174535]">
                <Store size={22} />
              </div>
              <div className="space-y-1">
                <p className="eyebrow">CATÁLOGO PÚBLICO</p>
                <h1 className="text-2xl font-semibold tracking-tight">{business.name}</h1>
                {business.description && (
                  <p className="text-xs text-muted-foreground">{business.description}</p>
                )}
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted-foreground">
                  {business.address && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} /> {business.address}
                    </span>
                  )}
                  {business.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={13} /> {business.phone}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="flex flex-wrap items-center gap-3">
            <div className="search-field flex-1 bg-white">
              <Search size={16} />
              <input
                aria-label="Buscar en catálogo"
                placeholder="Buscar productos…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filtrar por categoría"
              className="filter-select bg-white"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </section>

          {filtered.length ? (
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((product) => {
                const img = getImageUrl(product.image_path)
                return (
                  <article
                    key={product.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-white p-4"
                  >
                    <div>
                      {img ? (
                        <img
                          src={img}
                          alt={product.name}
                          className="mb-3 h-36 w-full rounded-lg object-cover border border-border"
                        />
                      ) : (
                        <div className="mb-3 flex h-36 w-full items-center justify-center rounded-lg bg-[#f3f6f3] text-[#174535]">
                          <Package size={28} />
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-sm font-semibold">{product.name}</h2>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            product.in_stock
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-neutral-100 text-neutral-500'
                          }`}
                        >
                          {product.in_stock ? 'Disponible' : 'Agotado'}
                        </span>
                      </div>
                      {product.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {product.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <strong className="text-base font-bold text-[#174535]">
                        {formatMoney(product.price)}
                      </strong>
                      <button
                        type="button"
                        disabled={!product.in_stock}
                        onClick={() => addToCart(product)}
                        className="button button-primary button-small disabled:cursor-not-allowed"
                      >
                        <Plus size={14} /> Agregar
                      </button>
                    </div>
                  </article>
                )
              })}
            </section>
          ) : (
            <div className="surface-card empty-state">
              <strong>No encontramos productos</strong>
              <p>Prueba otra búsqueda o categoría.</p>
            </div>
          )}
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-white p-5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart size={18} className="text-[#174535]" />
              <h2 className="text-sm font-semibold">Tu carrito ({cartCount})</h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => updateCart([])}
                className="text-xs text-muted-foreground hover:text-red-700"
              >
                Vaciar
              </button>
            )}
          </div>

          {cart.length ? (
            <>
              <ul className="my-4 space-y-3">
                {cart.map((item) => (
                  <li key={item.productId} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{item.name}</p>
                      <p className="text-muted-foreground">{formatMoney(item.price)}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => changeQty(item.productId, -1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-border"
                        aria-label="Restar"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="w-5 text-center font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => changeQty(item.productId, 1)}
                        className="flex h-6 w-6 items-center justify-center rounded border border-border"
                        aria-label="Sumar"
                      >
                        <Plus size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateCart(cart.filter((entry) => entry.productId !== item.productId))
                        }
                        className="ml-1 text-red-600"
                        aria-label="Eliminar"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="border-t border-border pt-3">
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>Total estimado</span>
                  <span>{formatMoney(cartTotal)}</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  El total final se valida en el servidor al confirmar.
                </p>
                <button
                  type="button"
                  onClick={proceedToCheckout}
                  className="button button-primary mt-4 w-full"
                >
                  {isAuthenticated ? 'Continuar al checkout' : 'Iniciar sesión para pedir'}
                </button>
              </div>
            </>
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Agrega productos del catálogo para armar tu pedido.
            </p>
          )}
        </aside>
      </main>
    </div>
  )
}
