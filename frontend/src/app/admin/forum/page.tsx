"use client"
import { apiFetch } from "@/lib/api"

import { useEffect, useState, useCallback } from "react"
import { useTranslations, useLocale } from "next-intl"
import { Flag, Pin, Trash2, MessageSquare, Megaphone } from "lucide-react"

type Post = {
  id: string
  content: string
  isPinned: boolean
  isFlagged: boolean
  isDeleted: boolean
  createdAt: string
  category: string
  user: { id: string; name: string | null; firstName: string | null }
  promo: { id: string; name: string }
}

type Promo = { id: string; name: string; track?: { name?: string } | null }

export default function AdminForumPage() {
  const t = useTranslations("admin_forum")
  const locale = useLocale()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "flagged" | "pinned">("all")
  const [promos, setPromos] = useState<Promo[]>([])
  const [showComposer, setShowComposer] = useState(false)
  const [announceForm, setAnnounceForm] = useState({ promoId: "", title: "", content: "" })
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null)

  const load = useCallback(async () => {
    const res = await apiFetch("/api/admin/forum/posts")
    if (res.ok) {
      const data = await res.json()
      setPosts(data.posts ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let mounted = true
    apiFetch("/api/admin/forum/posts")
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return
        setPosts(data.posts ?? [])
        setLoading(false)
      })
    apiFetch("/api/admin/promos")
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return
        setPromos(data.promos ?? [])
      })
    return () => { mounted = false }
  }, [])

  const patch = async (id: string, body: Partial<Post>) => {
    const res = await apiFetch(`/api/admin/forum/posts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    })
    if (res.ok) await load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t("delete_confirm"))) return
    const res = await apiFetch(`/api/admin/forum/posts/${id}`, { method: "DELETE" })
    if (res.ok) await load()
  }

  // Envoie une annonce dans le forum d'une promo — thread category ANNOUNCEMENT.
  // Le backend autorise les modérateurs à poster dans n'importe quelle promo.
  const sendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!announceForm.promoId || !announceForm.title.trim() || !announceForm.content.trim()) return
    setSending(true)
    setFeedback(null)
    const res = await apiFetch("/api/forum/threads", {
      method: "POST",
      body: JSON.stringify({
        promoId: announceForm.promoId,
        title: announceForm.title.trim(),
        content: announceForm.content.trim(),
        category: "ANNOUNCEMENT",
      }),
    })
    setSending(false)
    if (res.ok) {
      setFeedback({ ok: true, msg: t("sent") })
      setAnnounceForm({ promoId: "", title: "", content: "" })
      setShowComposer(false)
      await load()
    } else {
      setFeedback({ ok: false, msg: t("send_error") })
    }
  }

  const filtered = posts.filter((p) => {
    if (filter === "flagged") return p.isFlagged && !p.isDeleted
    if (filter === "pinned") return p.isPinned
    return true
  })

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-start justify-between gap-4 mb-2">
        <div>
          <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
          <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>
        <button
          onClick={() => setShowComposer(!showComposer)}
          className="flex items-center gap-2 text-sm text-white px-4 py-2 rounded-xl font-medium flex-shrink-0"
          style={{ background: "var(--primary)" }}
        >
          <Megaphone className="w-4 h-4" /> {t("new_announcement")}
        </button>
      </div>

      {feedback && (
        <div
          className="text-sm px-4 py-2.5 rounded-xl mb-4"
          style={{
            background: feedback.ok ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
            color: feedback.ok ? "var(--success)" : "var(--error)",
          }}
        >
          {feedback.msg}
        </div>
      )}

      {showComposer && (
        <form
          onSubmit={sendAnnouncement}
          className="border rounded-2xl p-5 mb-6"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <select
            value={announceForm.promoId}
            onChange={(e) => setAnnounceForm({ ...announceForm, promoId: e.target.value })}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            required
          >
            <option value="">{t("select_promo")}</option>
            {promos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}{p.track?.name ? ` — ${p.track.name}` : ""}
              </option>
            ))}
          </select>
          <input
            value={announceForm.title}
            onChange={(e) => setAnnounceForm({ ...announceForm, title: e.target.value })}
            placeholder={t("announcement_title")}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            required
          />
          <textarea
            value={announceForm.content}
            onChange={(e) => setAnnounceForm({ ...announceForm, content: e.target.value })}
            placeholder={t("announcement_content")}
            rows={4}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            required
          />
          <button
            disabled={sending}
            type="submit"
            className="text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}
          >
            {sending ? t("publishing") : t("publish")}
          </button>
        </form>
      )}

      <div className="flex gap-2 mb-6">
        {(["all", "flagged", "pinned"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium border"
            style={{
              borderColor: "var(--border)",
              background: filter === f ? "var(--primary)" : "var(--surface)",
              color: filter === f ? "white" : "var(--foreground)",
            }}
          >
            {f === "all" ? t("filter_all") : f === "flagged" ? t("filter_flagged") : t("filter_pinned")}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-8">{t("loading")}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium">{t("empty")}</div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((post) => (
            <div
              key={post.id}
              className="border rounded-2xl p-5"
              style={{ background: post.isDeleted ? "rgba(239,68,68,0.05)" : "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="text-sm font-medium">{post.user.firstName ?? post.user.name ?? "Anonyme"}</div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {post.promo.name} · {new Date(post.createdAt).toLocaleString(locale)}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {post.isPinned && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>{t("pinned")}</span>}
                  {post.isFlagged && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}>{t("flagged")}</span>}
                  {post.isDeleted && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)" }}>{t("deleted")}</span>}
                </div>
              </div>

              <p className="text-sm mb-4" style={{ color: post.isDeleted ? "var(--foreground-muted)" : "var(--foreground)" }}>
                {post.content}
              </p>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => patch(post.id, { isPinned: !post.isPinned })}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: post.isPinned ? "var(--primary)" : "var(--foreground)" }}
                >
                  <Pin className="w-3.5 h-3.5" /> {post.isPinned ? t("unpin") : t("pin")}
                </button>
                <button
                  onClick={() => patch(post.id, { isFlagged: !post.isFlagged })}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: post.isFlagged ? "var(--warning)" : "var(--foreground)" }}
                >
                  <Flag className="w-3.5 h-3.5" /> {post.isFlagged ? t("unflag") : t("flag")}
                </button>
                {!post.isDeleted && (
                  <button
                    onClick={() => handleDelete(post.id)}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border ml-auto"
                    style={{ borderColor: "rgba(239,68,68,0.3)", color: "var(--error)" }}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {t("delete")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
