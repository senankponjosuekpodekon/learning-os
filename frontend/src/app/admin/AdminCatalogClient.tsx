"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations } from "next-intl"
import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Plus, Pencil, Trash2, X, Save, Loader2 } from "lucide-react"

export type FieldType = "text" | "textarea" | "number" | "select" | "boolean"

export interface FieldSpec {
  key: string
  label: string
  type: FieldType
  required?: boolean
  options?: { value: string; label: string }[]
  placeholder?: string
  min?: number
  max?: number
  step?: number
}

// Les pages admin sont des Server Components : on ne peut pas passer de
// fonction en prop à ce Client Component (non sérialisable → React #441).
// On passe un formatType (string) résolu ici via ce registre.
export type ColumnFormatType = "boolean_yesno" | "nested_name" | "count_tracks"

const FORMATTERS: Record<ColumnFormatType, (value: unknown, item: Record<string, unknown>) => React.ReactNode> = {
  boolean_yesno: (v) => (v ? "Oui" : "Non"),
  nested_name: (v) => (v as { name?: string })?.name ?? "-",
  count_tracks: (v) => String((v as { tracks?: number })?.tracks ?? 0),
}

export interface ColumnSpec {
  key: string
  label: string
  formatType?: ColumnFormatType
}

interface AdminCatalogClientProps {
  title: string
  endpoint: string
  fields: FieldSpec[]
  columns: ColumnSpec[]
  initialItems: Record<string, unknown>[]
  extra?: React.ReactNode
}

export default function AdminCatalogClient({ title, endpoint, fields, columns, initialItems, extra }: AdminCatalogClientProps) {
  const t = useTranslations("admin_catalog")
  const router = useRouter()
  const [items, setItems] = useState<Record<string, unknown>[]>(initialItems)
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emptyForm = useCallback(() => {
    const form: Record<string, unknown> = {}
    for (const field of fields) {
      if (field.type === "boolean") form[field.key] = false
      else if (field.type === "number") form[field.key] = ""
      else form[field.key] = ""
    }
    return form
  }, [fields])

  const [form, setForm] = useState<Record<string, unknown>>(emptyForm)

  const reset = () => {
    setForm(emptyForm)
    setIsCreating(false)
    setEditing(null)
    setError(null)
  }

  const startCreate = () => {
    setForm(emptyForm)
    setIsCreating(true)
    setEditing(null)
    setError(null)
  }

  const startEdit = (item: Record<string, unknown>) => {
    setForm({ ...item })
    setEditing(item)
    setIsCreating(false)
    setError(null)
  }

  const updateField = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const serializeForm = (): Record<string, unknown> => {
    const data: Record<string, unknown> = {}
    for (const field of fields) {
      const value = form[field.key]
      if (field.type === "number") {
        data[field.key] = value === "" || value === undefined ? undefined : Number(value)
      } else if (field.type === "boolean") {
        data[field.key] = Boolean(value)
      } else {
        data[field.key] = value === "" || value === undefined ? undefined : value
      }
    }
    return data
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const data = serializeForm()
      const path = editing ? `${endpoint}/${editing.id}` : endpoint
      const method = editing ? "PATCH" : "POST"
      const res = await apiFetch(path, {
        method,
        body: JSON.stringify(data),
      })
      const json = (await res.json()) as { error?: string; [key: string]: unknown }

      if (!res.ok) {
        setError(json.error ?? t("save_error"))
        return
      }

      const key = Object.keys(json).find((k) => k !== "error")
      const saved = key ? (json[key] as Record<string, unknown>) : null

      if (editing && saved) {
        setItems((prev) => prev.map((it) => (it.id === saved.id ? saved : it)))
      } else if (saved) {
        setItems((prev) => [saved, ...prev])
      } else {
        router.refresh()
      }

      reset()
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("network_error"))
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id: string) => {
    if (!confirm(t("confirm_delete"))) return
    setLoading(true)
    try {
      const res = await apiFetch(`${endpoint}/${id}`, { method: "DELETE" })
      if (!res.ok) {
        const json = (await res.json()) as { error?: string }
        setError(json.error ?? t("delete_error"))
        return
      }
      setItems((prev) => prev.filter((it) => it.id !== id))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("network_error"))
    } finally {
      setLoading(false)
    }
  }

  const isOpen = isCreating || editing !== null

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{title}</h1>
        <button
          onClick={startCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" /> {t("add")}
        </button>
      </div>

      {extra && <div className="mb-6">{extra}</div>}

      {error && (
        <div className="mb-4 p-3 rounded-lg text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)" }}>
          {error}
        </div>
      )}

      <div className="border rounded-xl overflow-x-auto" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: "var(--border)" }}>
              {columns.map((col) => (
                <th key={col.key} className="text-left px-4 py-3 font-medium" style={{ color: "var(--foreground-muted)" }}>
                  {col.label}
                </th>
              ))}
              <th className="px-4 py-3 w-24" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={String(item.id)} className="border-b" style={{ borderColor: "var(--border)" }}>
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3">
                    {col.formatType ? FORMATTERS[col.formatType](item[col.key], item) : String(item[col.key] ?? "-")}
                  </td>
                ))}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => startEdit(item)} className="p-1.5 rounded-lg hover:opacity-80" style={{ color: "var(--foreground-muted)" }}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => remove(String(item.id))} className="p-1.5 rounded-lg hover:opacity-80" style={{ color: "var(--error)" }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-8 text-center" style={{ color: "var(--foreground-muted)" }}>
                  {t("empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.6)" }}>
          <div className="w-full max-w-lg rounded-2xl border p-6 max-h-[90vh] overflow-y-auto" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{editing ? t("edit") : t("create")}</h2>
              <button onClick={reset} className="p-1 rounded-lg" style={{ color: "var(--foreground-muted)" }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium mb-1" style={{ color: "var(--foreground-muted)" }}>
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  {field.type === "textarea" ? (
                    <textarea
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      required={field.required}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: "var(--border)" }}
                      rows={3}
                    />
                  ) : field.type === "select" ? (
                    <select
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      required={field.required}
                      className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <option value="">{t("select_placeholder")}</option>
                      {field.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "boolean" ? (
                    <input
                      type="checkbox"
                      checked={Boolean(form[field.key])}
                      onChange={(e) => updateField(field.key, e.target.checked)}
                      className="w-5 h-5 rounded"
                    />
                  ) : field.type === "number" ? (
                    <input
                      type="number"
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      required={field.required}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: "var(--border)" }}
                    />
                  ) : (
                    <input
                      type="text"
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => updateField(field.key, e.target.value)}
                      required={field.required}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
                      style={{ borderColor: "var(--border)" }}
                    />
                  )}
                </div>
              ))}

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={reset}
                  className="px-4 py-2 rounded-lg text-sm font-medium"
                  style={{ border: "1px solid var(--border)" }}
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                  style={{ background: "var(--primary)" }}
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {t("save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
