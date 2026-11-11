"use client"

import { useTranslations, useLocale } from "next-intl"
import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { apiFetch } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import { MessageSquare, Pin, Plus } from "lucide-react"

type Post = {
  id: string
  title: string | null
  content: string
  category: string
  isPinned: boolean
  createdAt: string
  user: { id: string; name: string | null; firstName: string | null }
  _count: { replies: number }
}

export default function ForumPage() {
  const t = useTranslations("forum")
  const locale = useLocale()
  const user = useAppStore((s) => s.user)
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ title: "", content: "", category: "GENERAL" })
  const [saving, setSaving] = useState(false)
  const [promoId, setPromoId] = useState<string | null>(null)

  const loadPromo = useCallback(async () => {
    // /api/promos/me n'existe pas — l'endpoint réel est /api/dashboard/promo.
    const res = await apiFetch("/api/dashboard/promo")
    const data = (await res.json()) as { promo?: { id: string } }
    if (res.ok && data.promo?.id) setPromoId(data.promo.id)
  }, [])

  const loadPosts = useCallback(async () => {
    const res = await apiFetch("/api/forum")
    const data = (await res.json()) as { posts: Post[] }
    if (res.ok) setPosts(data.posts ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    loadPromo()
    loadPosts()
  }, [loadPromo, loadPosts])

  async function createThread(e: React.FormEvent) {
    e.preventDefault()
    if (!promoId || !form.title || !form.content) return
    setSaving(true)
    const res = await apiFetch("/api/forum/threads", {
      method: "POST",
      body: JSON.stringify({ ...form, promoId }),
    })
    if (res.ok) {
      setForm({ title: "", content: "", category: "GENERAL" })
      setShowForm(false)
      await loadPosts()
    }
    setSaving(false)
  }

  const categories: Record<string, string> = {
    ANNOUNCEMENT: t("categories.ANNOUNCEMENT"),
    GENERAL: t("categories.GENERAL"),
    HELP: t("categories.HELP"),
  }

  if (loading) return <div className="p-4 md:p-8">{t("loading")}</div>

  return (
    <main className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 text-sm text-white px-4 py-2 rounded-xl font-medium"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" /> {t("new_thread")}
        </button>
      </div>

      {showForm && (
        <form onSubmit={createThread} className="border rounded-2xl p-5 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={t("title_placeholder")}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <textarea
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder={t("content_placeholder")}
            rows={4}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
          />
          <button
            disabled={saving}
            type="submit"
            className="text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}
          >
            {saving ? t("saving") : t("publish")}
          </button>
        </form>
      )}

      {posts.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium">{t("empty")}</div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/dashboard/forum/${post.id}`}
                className="block px-5 py-4 hover:opacity-80 transition-opacity"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-medium text-sm flex items-center gap-2">
                      {post.isPinned && <Pin className="w-3.5 h-3.5" style={{ color: "var(--primary)" }} />}
                      {post.title ?? t("untitled")}
                    </div>
                    <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
                      {post.user.firstName ?? post.user.name ?? t("anonymous")} · {new Date(post.createdAt).toLocaleDateString(locale)} · {categories[post.category] ?? post.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-xs" style={{ color: "var(--foreground-muted)" }}>
                    <MessageSquare className="w-3.5 h-3.5" /> {post._count.replies}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
