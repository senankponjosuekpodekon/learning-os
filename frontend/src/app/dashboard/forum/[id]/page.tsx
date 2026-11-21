"use client"

import { useTranslations, useLocale } from "next-intl"
import { useEffect, useState, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { apiFetch } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import { ArrowLeft, MessageSquare, Pin, Trash2 } from "lucide-react"
import Link from "next/link"

type User = { id: string; name: string | null; firstName: string | null }

type Post = {
  id: string
  title: string | null
  content: string
  category: string
  isPinned: boolean
  isDeleted: boolean
  createdAt: string
  user: User
  replies: Post[]
}

export default function ForumThreadPage() {
  const t = useTranslations("forum")
  const locale = useLocale()
  const { id } = useParams() as { id: string }
  const router = useRouter()
  const user = useAppStore((s) => s.user)
  const [thread, setThread] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  const [reply, setReply] = useState("")
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/forum/${id}`)
    const data = (await res.json()) as { thread: Post }
    if (res.ok) setThread(data.thread)
    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function submitReply(e: React.FormEvent) {
    e.preventDefault()
    if (!thread || !reply.trim()) return
    setSaving(true)
    const res = await apiFetch("/api/forum/replies", {
      method: "POST",
      body: JSON.stringify({
        parentId: thread.id,
        content: reply.trim(),
      }),
    })
    if (res.ok) {
      setReply("")
      await load()
    }
    setSaving(false)
  }

  async function deletePost(postId: string) {
    if (!confirm(t("delete_confirm"))) return
    const res = await apiFetch(`/api/forum/${postId}`, { method: "DELETE" })
    if (res.ok) {
      if (postId === id) {
        router.push("/dashboard/forum")
      } else {
        await load()
      }
    }
  }

  const canDelete = (post: Post) => user?.id === post.user.id || ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"].includes(user?.role ?? "")

  if (loading) return <div className="p-4 md:p-8">{t("loading_thread")}</div>
  if (!thread) return <div className="p-4 md:p-8">{t("not_found")}</div>

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <Link href="/dashboard/forum" className="flex items-center gap-1 text-sm mb-4 hover:underline" style={{ color: "var(--primary)" }}>
        <ArrowLeft className="w-4 h-4" /> {t("back_to_forum")}
      </Link>

      <div className="border rounded-2xl p-5 mb-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="font-medium text-lg flex items-center gap-2">
              {thread.isPinned && <Pin className="w-4 h-4" style={{ color: "var(--primary)" }} />}
              {thread.title ?? t("subject")}
            </div>
            <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
              {thread.user.firstName ?? thread.user.name ?? t("anonymous")} · {new Date(thread.createdAt).toLocaleDateString(locale)}
            </div>
          </div>
          {canDelete(thread) && (
            <button onClick={() => deletePost(thread.id)} className="p-1.5 rounded-lg" style={{ color: "var(--error)" }}>
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-sm whitespace-pre-line">{thread.content}</p>
      </div>

      <div className="space-y-3 mb-6">
        {thread.replies.map((r) => (
          <div key={r.id} className="border rounded-2xl p-4 ml-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <div className="font-medium text-sm">{r.user.firstName ?? r.user.name ?? t("anonymous")}</div>
                <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{new Date(r.createdAt).toLocaleDateString(locale)}</div>
              </div>
              {canDelete(r) && (
                <button onClick={() => deletePost(r.id)} className="p-1 rounded-lg" style={{ color: "var(--error)" }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-sm whitespace-pre-line">{r.content}</p>
          </div>
        ))}
      </div>

      <form onSubmit={submitReply} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><MessageSquare className="w-4 h-4" /> {t("reply_title")}</h3>
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={4}
          placeholder={t("reply_placeholder")}
          className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
          style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
        />
        <button
          disabled={saving || !reply.trim()}
          type="submit"
          className="text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
          style={{ background: "var(--primary)" }}
        >
          {saving ? t("sending") : t("reply_verb")}
        </button>
      </form>
    </main>
  )
}
