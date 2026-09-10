"use client"

import { useState } from "react"
import { Send, Trophy, Users, Calendar, MessageSquare, ChevronDown, ChevronUp } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type ForumUser = { id: string; name: string | null; firstName: string | null }
type Reply = { id: string; content: string; createdAt: string; user: ForumUser }
type Post = { id: string; content: string; createdAt: string; user: ForumUser; replies: Reply[] }
type Member = {
  id: string
  joinedAt: string
  user: {
    id: string; name: string | null; firstName: string | null; lastName: string | null
    enrollments: Array<{
      gpa: { currentGpa: number } | null
      seriousnessScore: { total: number } | null
    }>
  }
}
type Event = { id: string; title: string; description: string | null; scheduledAt: string }
export type Promo = {
  id: string; name: string; status: string
  track: { name: string; domain: { name: string } }
  _count: { members: number }
  members: Member[]
  forumPosts: Post[]
  events: Event[]
}

const tabs = [
  { id: "forum", label: "Forum", icon: MessageSquare },
  { id: "members", label: "Membres", icon: Users },
  { id: "leaderboard", label: "Classement", icon: Trophy },
  { id: "events", label: "Événements", icon: Calendar },
]

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "à l'instant"
  if (mins < 60) return `il y a ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `il y a ${hrs}h`
  return `il y a ${Math.floor(hrs / 24)}j`
}

function Avatar({ name, size = 8 }: { name: string | null; size?: number }) {
  const initials = name ? name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) : "?"
  return (
    <div
      className={`w-${size} h-${size} rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0`}
      style={{ background: "var(--primary)", width: `${size * 4}px`, height: `${size * 4}px`, fontSize: size < 8 ? "10px" : "12px" }}
    >
      {initials}
    </div>
  )
}

function PostCard({ post, promoId }: { post: Post; promoId: string }) {
  const [showReplies, setShowReplies] = useState(false)
  const [replyContent, setReplyContent] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [localReplies, setLocalReplies] = useState(post.replies)

  const submitReply = async () => {
    if (!replyContent.trim()) return
    setIsSubmitting(true)
    try {
      const res = await fetch(`${apiUrl}/api/forum/post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ promoId, content: replyContent, parentId: post.id }),
      })
      if (res.ok) {
        const newReply = await res.json()
        setLocalReplies((prev) => [...prev, newReply])
        setReplyContent("")
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="flex items-start gap-3">
        <Avatar name={post.user.name} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium">{post.user.firstName ?? post.user.name ?? "Anonyme"}</span>
            <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{timeAgo(post.createdAt)}</span>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "var(--foreground)" }}>{post.content}</p>

          <button
            onClick={() => setShowReplies(!showReplies)}
            className="flex items-center gap-1.5 text-xs mt-3 transition-colors hover:opacity-80"
            style={{ color: "var(--foreground-muted)" }}
          >
            {showReplies ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {localReplies.length > 0 ? `${localReplies.length} réponse${localReplies.length > 1 ? "s" : ""}` : "Répondre"}
          </button>

          {showReplies && (
            <div className="mt-4 space-y-3 pl-4 border-l" style={{ borderColor: "var(--border)" }}>
              {localReplies.map((reply) => (
                <div key={reply.id} className="flex items-start gap-2">
                  <Avatar name={reply.user.name} size={6} />
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-medium">{reply.user.firstName ?? reply.user.name}</span>
                      <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{timeAgo(reply.createdAt)}</span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--foreground-muted)" }}>{reply.content}</p>
                  </div>
                </div>
              ))}

              <div className="flex gap-2 mt-2">
                <input
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && submitReply()}
                  placeholder="Ta réponse..."
                  className="flex-1 rounded-lg px-3 py-2 text-xs outline-none"
                  style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--foreground)" }}
                />
                <button
                  onClick={submitReply}
                  disabled={isSubmitting || !replyContent.trim()}
                  className="px-3 py-2 rounded-lg text-white text-xs disabled:opacity-50"
                  style={{ background: "var(--primary)" }}
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function PromoClient({ promo, currentUserId }: { promo: Promo; currentUserId: string }) {
  const [activeTab, setActiveTab] = useState("forum")
  const [newPost, setNewPost] = useState("")
  const [isPosting, setIsPosting] = useState(false)
  const [posts, setPosts] = useState(promo.forumPosts)

  const submitPost = async () => {
    if (!newPost.trim()) return
    setIsPosting(true)
    try {
      const res = await fetch(`${apiUrl}/api/forum/post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ promoId: promo.id, content: newPost }),
      })
      if (res.ok) {
        const post = await res.json()
        setPosts((prev) => [post, ...prev])
        setNewPost("")
      }
    } finally {
      setIsPosting(false)
    }
  }

  const sortedMembers = [...promo.members].sort((a, b) => {
    const gpaA = a.user.enrollments[0]?.gpa?.currentGpa ?? 0
    const gpaB = b.user.enrollments[0]?.gpa?.currentGpa ?? 0
    return gpaB - gpaA
  })

  const leader = sortedMembers[0]?.user

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">{promo.name}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {promo.track.name} · {promo.track.domain.name} · {promo._count.members} membres
        </p>
        {leader && (
          <div className="mt-3 inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border" style={{ borderColor: "rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.08)", color: "var(--warning)" }}>
            ⭐ Chef de promo · {leader.firstName ?? leader.name ?? "Anonyme"}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b overflow-x-auto" style={{ borderColor: "var(--border)" }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex items-center gap-2 px-3 md:px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px flex-shrink-0 whitespace-nowrap"
            style={{
              borderColor: activeTab === tab.id ? "var(--primary)" : "transparent",
              color: activeTab === tab.id ? "var(--primary)" : "var(--foreground-muted)",
            }}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Forum */}
      {activeTab === "forum" && (
        <div className="space-y-4">
          {/* Composer */}
          <div className="border rounded-2xl p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <textarea
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              placeholder="Partage une ressource, pose une question, aide un camarade..."
              rows={3}
              className="w-full text-sm outline-none resize-none rounded-lg"
              style={{ background: "transparent", color: "var(--foreground)" }}
            />
            <div className="flex justify-end mt-2">
              <button
                onClick={submitPost}
                disabled={isPosting || !newPost.trim()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50"
                style={{ background: "var(--primary)" }}
              >
                <Send className="w-4 h-4" />
                {isPosting ? "Envoi..." : "Publier"}
              </button>
            </div>
          </div>

          {posts.length === 0 ? (
            <div className="text-center py-12" style={{ color: "var(--foreground-muted)" }}>
              <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <div className="font-medium mb-1">Aucun post pour le moment</div>
              <div className="text-sm">Sois le premier à briser la glace 👋</div>
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} promoId={promo.id} />
            ))
          )}
        </div>
      )}

      {/* Membres */}
      {activeTab === "members" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {promo.members.map((m) => {
            const gpa = m.user.enrollments[0]?.gpa?.currentGpa
            const seriousness = m.user.enrollments[0]?.seriousnessScore?.total
            return (
              <div
                key={m.id}
                className="flex items-center gap-3 p-4 rounded-2xl border"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <Avatar name={m.user.name} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {m.user.firstName && m.user.lastName
                      ? `${m.user.firstName} ${m.user.lastName}`
                      : m.user.name ?? "Apprenant"}
                  </div>
                  <div className="text-xs mt-0.5 flex gap-3" style={{ color: "var(--foreground-muted)" }}>
                    {gpa !== undefined && gpa !== null && (
                      <span>GPA <strong style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>{gpa.toFixed(1)}</strong></span>
                    )}
                    {seriousness !== undefined && seriousness !== null && (
                      <span>Sérieux <strong>{seriousness}%</strong></span>
                    )}
                  </div>
                </div>
                {m.user.id === currentUserId && (
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>Moi</span>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Classement */}
      {activeTab === "leaderboard" && (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
            Classement par GPA
          </div>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {sortedMembers.map((m, i) => {
              const gpa = m.user.enrollments[0]?.gpa?.currentGpa
              const seriousness = m.user.enrollments[0]?.seriousnessScore?.total
              const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null
              return (
                <div
                  key={m.id}
                  className="flex items-center gap-4 px-5 py-4"
                  style={{ background: m.user.id === currentUserId ? "rgba(99,102,241,0.05)" : "transparent" }}
                >
                  <div className="w-7 text-center text-sm font-bold" style={{ color: "var(--foreground-muted)" }}>
                    {medal ?? `#${i + 1}`}
                  </div>
                  <Avatar name={m.user.name} />
                  <div className="flex-1">
                    <div className="text-sm font-medium">
                      {m.user.firstName ?? m.user.name ?? "Apprenant"}
                      {m.user.id === currentUserId && (
                        <span className="ml-2 text-xs" style={{ color: "var(--primary)" }}>← toi</span>
                      )}
                    </div>
                    {seriousness !== undefined && seriousness !== null && (
                      <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                        Sérieux : {seriousness}%
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    {gpa !== undefined && gpa !== null ? (
                      <div className="font-bold" style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>
                        {gpa.toFixed(1)}<span className="text-xs font-normal" style={{ color: "var(--foreground-muted)" }}>/20</span>
                      </div>
                    ) : (
                      <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>N/A</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Événements */}
      {activeTab === "events" && (
        <div className="space-y-3">
          {promo.events.length === 0 ? (
            <div className="text-center py-12" style={{ color: "var(--foreground-muted)" }}>
              <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <div className="font-medium mb-1">Aucun événement prévu</div>
              <div className="text-sm">Les webinaires et soutiens apparaîtront ici.</div>
            </div>
          ) : (
            promo.events.map((event) => (
              <div
                key={event.id}
                className="border rounded-2xl p-5 flex items-start gap-4"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div
                  className="w-12 h-12 rounded-xl flex flex-col items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(99,102,241,0.1)" }}
                >
                  <div className="text-lg font-bold" style={{ color: "var(--primary)" }}>
                    {new Date(event.scheduledAt).getDate()}
                  </div>
                  <div className="text-xs" style={{ color: "var(--primary)" }}>
                    {new Date(event.scheduledAt).toLocaleDateString("fr-FR", { month: "short" })}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-sm mb-1">{event.title}</div>
                  {event.description && (
                    <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{event.description}</div>
                  )}
                  <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
                    {new Date(event.scheduledAt).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
