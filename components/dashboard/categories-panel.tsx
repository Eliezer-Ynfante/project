'use client'

import { useState } from 'react'
import { Edit3, FolderKanban, Plus, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { categorySchema } from '@/lib/validations/schemas'
import type { Category, Product } from '@/types'

export function CategoriesPanel({
  businessId,
  isOwner,
  initialCategories,
  products,
  showForm,
  onToggleForm,
  onCategoriesChange,
}: {
  businessId: string
  isOwner: boolean
  initialCategories: Category[]
  products: Product[]
  showForm: boolean
  onToggleForm: (open: boolean) => void
  onCategoriesChange: (categories: Category[]) => void
}) {
  const [categories, setCategories] = useState<Category[]>(initialCategories)
  const [editing, setEditing] = useState<Category | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  function sync(next: Category[]) {
    setCategories(next)
    onCategoriesChange(next)
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFeedback('')
    const form = new FormData(event.currentTarget)
    const parsed = categorySchema.safeParse({
      name: form.get('name'),
      description: String(form.get('description') ?? '').trim() || null,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nombre de categoría inválido.')
      return
    }

    setPending(true)
    const supabase = createClient()
    if (editing) {
      const { data, error: updateError } = await supabase
        .from('categories')
        .update({
          name: parsed.data.name,
          description: parsed.data.description ?? null,
        })
        .eq('id', editing.id)
        .eq('business_id', businessId)
        .select('id,business_id,name,description,created_at')
        .single()
      setPending(false)

      if (updateError) {
        setError(
          updateError.code === '23505'
            ? 'Ya existe una categoría con ese nombre.'
            : 'No se pudo actualizar la categoría.',
        )
        return
      }
      sync(
        categories
          .map((cat) => (cat.id === editing.id ? (data as Category) : cat))
          .sort((a, b) => a.name.localeCompare(b.name)),
      )
      setEditing(null)
      onToggleForm(false)
      setFeedback('Categoría actualizada.')
    } else {
      const { data, error: insertError } = await supabase
        .from('categories')
        .insert({
          business_id: businessId,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
        })
        .select('id,business_id,name,description,created_at')
        .single()
      setPending(false)

      if (insertError) {
        setError(
          insertError.code === '23505'
            ? 'Ya existe una categoría con ese nombre.'
            : 'No se pudo guardar la categoría.',
        )
        return
      }
      sync([...categories, data as Category].sort((a, b) => a.name.localeCompare(b.name)))
      onToggleForm(false)
      setFeedback('Categoría creada.')
    }
  }

  async function removeCategory(cat: Category) {
    setPending(true)
    setError('')
    setFeedback('')
    const { error: deleteError } = await createClient()
      .from('categories')
      .delete()
      .eq('id', cat.id)
      .eq('business_id', businessId)
    setPending(false)

    if (deleteError) {
      setError('No se pudo eliminar la categoría.')
      return
    }
    sync(categories.filter((item) => item.id !== cat.id))
    setFeedback('Categoría eliminada.')
  }

  const formOpen = showForm || Boolean(editing)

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

      <section className="surface-card category-panel">
        {formOpen && isOwner && (
          <form
            className="grid gap-3 border-b border-border py-4 sm:grid-cols-3 sm:items-end"
            onSubmit={saveCategory}
            key={editing?.id ?? 'new-cat'}
          >
            <label className="grid gap-1 text-xs font-semibold">
              Nombre
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={editing?.name ?? ''}
                placeholder="Ej. Abarrotes"
                className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Descripción <span className="optional">Opcional</span>
              <input
                name="description"
                maxLength={300}
                defaultValue={editing?.description ?? ''}
                placeholder="Detalle breve"
                className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
            <div className="flex gap-2">
              <button className="button button-primary button-small" disabled={pending} type="submit">
                {pending ? 'Guardando…' : editing ? 'Actualizar' : 'Guardar'}
              </button>
              <button
                className="button button-quiet button-small"
                type="button"
                onClick={() => {
                  setEditing(null)
                  onToggleForm(false)
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {categories.length ? (
          <div className="category-list">
            {categories.map((cat) => {
              const count = products.filter((p) => p.category_id === cat.id).length
              return (
                <div className="category-row" key={cat.id}>
                  <span className="category-icon">
                    <FolderKanban size={17} />
                  </span>
                  <span>
                    <strong>{cat.name}</strong>
                    <small>
                      {count} productos asociados{cat.description ? ` · ${cat.description}` : ''}
                    </small>
                  </span>
                  {isOwner && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="table-action inline-flex items-center gap-1"
                        onClick={() => {
                          setEditing(cat)
                          onToggleForm(true)
                        }}
                      >
                        <Edit3 size={13} /> Editar
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        className="table-action inline-flex items-center gap-1 text-red-700"
                        onClick={() => removeCategory(cat)}
                      >
                        <Trash2 size={13} /> Eliminar
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="empty-state">
            <strong>Crea tu primera categoría</strong>
            <p>Agrupa productos para organizarlos en tu bodega y catálogo público.</p>
            {isOwner && (
              <button
                className="button button-primary button-small"
                onClick={() => onToggleForm(true)}
              >
                <Plus size={15} /> Nueva categoría
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
