"use client"

import { useEffect, useState, useCallback } from "react"
import { Flag, Pin, Trash2, MessageSquare } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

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

export default function AdminForumPage() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<"all" | "flagged" | "pinned">("all")

  const load = useCallback(async () => {
    const res = await fetch(`${apiUrl}/api/admin/forum/posts`, { credentials: "include" })
    if (res.ok) {
      const data = await res.json()
      setPosts(data.posts ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let mounted = true
    fetch(`${apiUrl}/api/admin/forum/posts`, { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return
        setPosts(data.posts ?? [])
        setLoading(false)
      })
    return () => { mounted = false }
  }, [])

  const patch = async (id: string, body: Partial<Post>) => {
    const res = await fetch(`${apiUrl}/api/admin/forum/posts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    })
    if (res.ok) await load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Marquer ce post comme supprimé ?")) return
    const res = await fetch(`${apiUrl}/api/admin/forum/posts/${id}`, { method: "DELETE", credentials: "include" })
    if (res.ok) await load()
  }

  const filtered = posts.filter((p) => {
    if (filter === "flagged") return p.isFlagged && !p.isDeleted
    if (filter === "pinned") return p.isPinned
    return true
  })

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Modération forum</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        Gère les posts signalés, épinglés et supprimés.
      </p>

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
            {f === "all" ? "Tous" : f === "flagged" ? "Signalés" : "Épinglés"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-8">Chargement...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium">Aucun post à modérer</div>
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
                    {post.promo.name} · {new Date(post.createdAt).toLocaleString("fr-FR")}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {post.isPinned && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>Épinglé</span>}
                  {post.isFlagged && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}>Signalé</span>}
                  {post.isDeleted && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)" }}>Supprimé</span>}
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
                  <Pin className="w-3.5 h-3.5" /> {post.isPinned ? "Désépingler" : "Épingler"}
                </button>
                <button
                  onClick={() => patch(post.id, { isFlagged: !post.isFlagged })}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: post.isFlagged ? "var(--warning)" : "var(--foreground)" }}
                >
                  <Flag className="w-3.5 h-3.5" /> {post.isFlagged ? "Retirer signalement" : "Signaler"}
                </button>
                {!post.isDeleted && (
                  <button
                    onClick={() => handleDelete(post.id)}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border ml-auto"
                    style={{ borderColor: "rgba(239,68,68,0.3)", color: "var(--error)" }}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer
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
