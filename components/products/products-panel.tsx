'use client'

import { useMemo, useState } from 'react'
import { Edit3, Eye, ImagePlus, LoaderCircle, Package, Plus, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateLima, formatMoney } from '@/lib/format'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_PRODUCT_IMAGE_BYTES,
  productSchema,
} from '@/lib/validations/schemas'
import type { Category, Product } from '@/types'

const PAGE_SIZE = 10

export function ProductsPanel({
  businessId,
  isOwner,
  initialProducts,
  categories,
  showForm,
  onToggleForm,
  onProductsChange,
}: {
  businessId: string
  isOwner: boolean
  initialProducts: Product[]
  categories: Category[]
  showForm: boolean
  onToggleForm: (open: boolean) => void
  onProductsChange: (products: Product[]) => void
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [detailProduct, setDetailProduct] = useState<Product | null>(null)
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [sortBy, setSortBy] = useState<'name' | 'price_asc' | 'price_desc' | 'stock_asc'>('name')
  const [page, setPage] = useState(1)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''

  function getImageUrl(path: string | null) {
    if (!path) return null
    if (path.startsWith('http')) return path
    return `${supabaseUrl}/storage/v1/object/public/product-images/${path}`
  }

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const matchQuery = `${p.name} ${p.sku}`.toLowerCase().includes(query.toLowerCase())
      const matchCat = categoryFilter === 'all' || p.category_id === categoryFilter
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
            ? p.is_active
            : !p.is_active
      return matchQuery && matchCat && matchStatus
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return Number(a.price) - Number(b.price)
      if (sortBy === 'price_desc') return Number(b.price) - Number(a.price)
      if (sortBy === 'stock_asc') return a.stock - b.stock
      return a.name.localeCompare(b.name)
    })
  }, [products, query, categoryFilter, statusFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function syncProducts(next: Product[]) {
    setProducts(next)
    onProductsChange(next)
  }

  async function uploadImage(file: File): Promise<string | null> {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      throw new Error('Formato de imagen inválido. Usa JPG, PNG o WebP.')
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      throw new Error('La imagen supera el tamaño máximo permitido de 2 MB.')
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const filePath = `${businessId}/${crypto.randomUUID()}.${ext}`
    const { error: uploadError } = await createClient()
      .storage.from('product-images')
      .upload(filePath, file, { cacheControl: '3600', upsert: false })

    if (uploadError) {
      throw new Error('No se pudo subir la imagen a Supabase Storage.')
    }
    return filePath
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFeedback('')

    const form = new FormData(event.currentTarget)
    const initialStockRaw = Number(form.get('stock') || 0)
    const parsed = productSchema.safeParse({
      name: form.get('name'),
      sku: form.get('sku'),
      description: String(form.get('description') ?? '').trim() || null,
      price: Number(form.get('price')),
      cost_price: form.get('cost_price') ? Number(form.get('cost_price')) : null,
      stock: editingProduct ? editingProduct.stock : initialStockRaw,
      min_stock: Number(form.get('min_stock') || 0),
      category_id: form.get('category_id') ? String(form.get('category_id')) : null,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del producto.')
      return
    }

    setPending(true)
    try {
      let imagePath = editingProduct?.image_path ?? null
      if (imageFile) {
        imagePath = await uploadImage(imageFile)
      }

      const supabase = createClient()
      if (editingProduct) {
        const { data, error: updateError } = await supabase
          .from('products')
          .update({
            name: parsed.data.name,
            sku: parsed.data.sku,
            description: parsed.data.description ?? null,
            price: parsed.data.price,
            cost_price: parsed.data.cost_price ?? null,
            min_stock: parsed.data.min_stock,
            category_id: parsed.data.category_id ?? null,
            image_path: imagePath,
          })
          .eq('id', editingProduct.id)
          .eq('business_id', businessId)
          .select(
            'id,business_id,category_id,name,sku,description,price,cost_price,stock,min_stock,image_path,is_active,created_at,updated_at,category:categories(name)',
          )
          .single()

        if (updateError) {
          setError(
            updateError.code === '23505'
              ? 'Ese SKU ya existe en este negocio.'
              : 'No se pudo actualizar el producto.',
          )
          setPending(false)
          return
        }

        const updated = {
          ...(data as unknown as Product),
          category: Array.isArray((data as { category: unknown }).category)
            ? ((data as { category: { name: string }[] }).category[0] ?? null)
            : (data as { category: { name: string } | null }).category,
        }
        syncProducts(products.map((item) => (item.id === editingProduct.id ? updated : item)))
        setEditingProduct(null)
        setImageFile(null)
        onToggleForm(false)
        setFeedback('Producto actualizado correctamente.')
      } else {
        const { data, error: insertError } = await supabase
          .from('products')
          .insert({
            business_id: businessId,
            category_id: parsed.data.category_id ?? null,
            name: parsed.data.name,
            sku: parsed.data.sku,
            description: parsed.data.description ?? null,
            price: parsed.data.price,
            cost_price: parsed.data.cost_price ?? null,
            stock: 0,
            min_stock: parsed.data.min_stock,
            image_path: imagePath,
          })
          .select(
            'id,business_id,category_id,name,sku,description,price,cost_price,stock,min_stock,image_path,is_active,created_at,updated_at,category:categories(name)',
          )
          .single()

        if (insertError) {
          setError(
            insertError.code === '23505'
              ? 'Ese SKU ya existe en este negocio.'
              : 'No se pudo guardar el producto.',
          )
          setPending(false)
          return
        }

        let created = {
          ...(data as unknown as Product),
          category: Array.isArray((data as { category: unknown }).category)
            ? ((data as { category: { name: string }[] }).category[0] ?? null)
            : (data as { category: { name: string } | null }).category,
        }

        // Registrar stock inicial de forma auditable si es > 0
        if (initialStockRaw > 0) {
          const { error: movError } = await supabase.rpc('record_inventory_movement', {
            target_business: businessId,
            target_product: created.id,
            delta: initialStockRaw,
            kind: 'inbound',
            note: 'Stock inicial al crear producto',
          })
          if (!movError) {
            created = { ...created, stock: initialStockRaw }
          }
        }

        syncProducts([...products, created].sort((a, b) => a.name.localeCompare(b.name)))
        setImageFile(null)
        onToggleForm(false)
        setFeedback('Producto registrado correctamente.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado al guardar producto.')
    } finally {
      setPending(false)
    }
  }

  async function toggleProduct(product: Product) {
    setPending(true)
    setError('')
    setFeedback('')
    const nextActive = !product.is_active
    const { error: updateError } = await createClient()
      .from('products')
      .update({ is_active: nextActive })
      .eq('id', product.id)
      .eq('business_id', businessId)
    setPending(false)

    if (updateError) {
      setError('No se pudo actualizar el estado del producto.')
      return
    }
    syncProducts(
      products.map((item) => (item.id === product.id ? { ...item, is_active: nextActive } : item)),
    )
    setFeedback(
      nextActive ? 'Producto activado.' : 'Producto desactivado; se conserva su historial.',
    )
  }

  const formOpen = showForm || Boolean(editingProduct)

  return (
    <div className="space-y-4">
      {(feedback || error) && (
        <div
          className={`feedback ${error ? 'feedback-error' : ''}`}
          role={error ? 'alert' : 'status'}
        >
          {error || feedback}
          <button
            onClick={() => {
              setError('')
              setFeedback('')
            }}
            aria-label="Cerrar mensaje"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {formOpen && isOwner && (
        <section className="surface-card form-card">
          <div className="card-heading">
            <div>
              <h2>{editingProduct ? `Editar: ${editingProduct.name}` : 'Agregar producto'}</h2>
              <p>
                {editingProduct
                  ? 'Actualiza datos, precio o imagen del producto.'
                  : 'Si ingresas stock inicial, se registrará automáticamente un movimiento de entrada.'}
              </p>
            </div>
            <button
              className="icon-button"
              onClick={() => {
                setEditingProduct(null)
                setImageFile(null)
                onToggleForm(false)
              }}
              aria-label="Cerrar"
            >
              <X size={17} />
            </button>
          </div>

          <form className="product-form" onSubmit={handleSave} key={editingProduct?.id ?? 'new'}>
            <label>
              Nombre
              <input
                name="name"
                required
                maxLength={160}
                defaultValue={editingProduct?.name ?? ''}
                placeholder="Ej. Arroz extra graneado 1 kg"
              />
            </label>
            <label>
              SKU
              <input
                name="sku"
                required
                maxLength={64}
                defaultValue={editingProduct?.sku ?? ''}
                placeholder="AB-001"
              />
            </label>
            <label>
              Categoría
              <select name="category_id" defaultValue={editingProduct?.category_id ?? ''}>
                <option value="">Sin categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Precio de venta (S/)
              <input
                name="price"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                required
                defaultValue={editingProduct?.price ?? ''}
                placeholder="0.00"
              />
            </label>
            <label>
              Precio de costo <span className="optional">Opcional</span>
              <input
                name="cost_price"
                type="number"
                min="0"
                max="1000000"
                step="0.01"
                defaultValue={editingProduct?.cost_price ?? ''}
                placeholder="0.00"
              />
            </label>
            {!editingProduct ? (
              <label>
                Stock inicial
                <input
                  name="stock"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  defaultValue="0"
                />
              </label>
            ) : (
              <label>
                Stock mínimo
                <input
                  name="min_stock"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  defaultValue={editingProduct.min_stock}
                />
              </label>
            )}
            {!editingProduct && (
              <label>
                Stock mínimo
                <input
                  name="min_stock"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  defaultValue="0"
                />
              </label>
            )}
            <label>
              Imagen (JPG/PNG/WebP · máx. 2 MB)
              <span className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="pt-2 text-xs"
                />
                <ImagePlus size={16} className="text-muted-foreground" />
              </span>
            </label>
            <label className="form-wide">
              Descripción <span className="optional">Opcional</span>
              <textarea
                name="description"
                maxLength={500}
                rows={2}
                defaultValue={editingProduct?.description ?? ''}
                placeholder="Detalles útiles para tu equipo y catálogo"
              />
            </label>

            <div className="form-actions">
              <button
                type="button"
                className="button button-quiet"
                onClick={() => {
                  setEditingProduct(null)
                  setImageFile(null)
                  onToggleForm(false)
                }}
              >
                Cancelar
              </button>
              <button type="submit" className="button button-primary" disabled={pending}>
                {pending ? <LoaderCircle className="spin" size={15} /> : null}
                {pending ? 'Guardando…' : editingProduct ? 'Actualizar producto' : 'Guardar producto'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="surface-card table-card">
        <div className="table-toolbar flex-wrap">
          <div className="search-field">
            <Search size={16} />
            <input
              aria-label="Buscar producto"
              placeholder="Buscar por nombre o SKU"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <select
            aria-label="Filtrar por categoría"
            className="filter-select"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="all">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por estado"
            className="filter-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
              setPage(1)
            }}
          >
            <option value="all">Todos los estados</option>
            <option value="active">Solo activos</option>
            <option value="inactive">Solo inactivos</option>
          </select>
          <select
            aria-label="Ordenar productos"
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="name">Orden: Nombre (A-Z)</option>
            <option value="price_asc">Precio: menor a mayor</option>
            <option value="price_desc">Precio: mayor a menor</option>
            <option value="stock_asc">Stock: menor a mayor</option>
          </select>
          <span className="result-count">{filtered.length} productos</span>
        </div>

        {paginated.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Precio</th>
                    <th>Stock</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((product) => {
                    const thumb = getImageUrl(product.image_path)
                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="product-cell">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={product.name}
                                className="h-8 w-8 rounded-lg object-cover border border-border"
                              />
                            ) : (
                              <span className="product-avatar">
                                <Package size={16} />
                              </span>
                            )}
                            <span>
                              <strong>{product.name}</strong>
                              <small>{product.sku}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          {product.category?.name ?? (
                            <span className="muted-text">Sin categoría</span>
                          )}
                        </td>
                        <td className="money-cell">{formatMoney(product.price)}</td>
                        <td>
                          <span
                            className={
                              product.stock <= product.min_stock ? 'stock-low' : 'stock-normal'
                            }
                          >
                            {product.stock}
                          </span>
                          <small className="table-sub">mín. {product.min_stock}</small>
                        </td>
                        <td>
                          <span
                            className={`product-status ${
                              product.is_active ? 'product-status-on' : 'product-status-off'
                            }`}
                          >
                            <span />
                            {product.is_active ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="table-action inline-flex items-center gap-1"
                              onClick={() => setDetailProduct(product)}
                            >
                              <Eye size={13} /> Ver
                            </button>
                            {isOwner && (
                              <>
                                <button
                                  type="button"
                                  className="table-action inline-flex items-center gap-1"
                                  onClick={() => {
                                    setEditingProduct(product)
                                    onToggleForm(true)
                                  }}
                                >
                                  <Edit3 size={13} /> Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={pending}
                                  onClick={() => toggleProduct(product)}
                                  className="table-action"
                                >
                                  {product.is_active ? 'Desactivar' : 'Activar'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="text-muted-foreground">
                  Página {currentPage} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="button button-quiet button-small"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    className="button button-quiet button-small"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <strong>{query ? 'Sin coincidencias' : 'Aún no hay productos'}</strong>
            <p>
              {query
                ? 'Prueba con otro nombre, SKU o filtro.'
                : 'Agrega tu primer producto para empezar a controlar el catálogo.'}
            </p>
            {isOwner && (
              <button
                className="button button-primary button-small"
                onClick={() => onToggleForm(true)}
              >
                <Plus size={15} /> Agregar producto
              </button>
            )}
          </div>
        )}
      </section>

      {detailProduct && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailProduct(null)
          }}
        >
          <section className="movement-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">DETALLE · {detailProduct.sku}</p>
                <h2>{detailProduct.name}</h2>
                <p>{detailProduct.category?.name ?? 'Sin categoría'}</p>
              </div>
              <button
                className="icon-button"
                onClick={() => setDetailProduct(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              {getImageUrl(detailProduct.image_path) && (
                <img
                  src={getImageUrl(detailProduct.image_path)!}
                  alt={detailProduct.name}
                  className="h-44 w-full rounded-xl object-cover border border-border"
                />
              )}
              <p className="text-muted-foreground">
                {detailProduct.description || 'Sin descripción registrada.'}
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-neutral-50 p-3">
                <div>
                  <span className="text-muted-foreground">Precio venta:</span>{' '}
                  <strong>{formatMoney(detailProduct.price)}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Costo:</span>{' '}
                  <strong>
                    {detailProduct.cost_price != null
                      ? formatMoney(detailProduct.cost_price)
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Stock actual:</span>{' '}
                  <strong>{detailProduct.stock}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground">Stock mínimo:</span>{' '}
                  <strong>{detailProduct.min_stock}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Última actualización:</span>{' '}
                  <strong>{formatDateLima(detailProduct.updated_at)}</strong>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
