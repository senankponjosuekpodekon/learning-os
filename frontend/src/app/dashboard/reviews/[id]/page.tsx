"use client"
import { API_URL as apiUrl } from "@/lib/api"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, CheckCircle, Clock, Send } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { LoadingSpinner } from "@/components/loading-spinner"

type Review = {
  id: string
  module: { title: string; code: string; description: string }
  status: string
  questions: { id: string; question: string }[]
  answers: { questionId: string; answer: string }[] | null
  score: number | null
  notes: string | null
  type: string
}

export default function ReviewDetailPage() {
  const params = useParams()
  const id = params.id as string

  const [review, setReview] = useState<Review | null>(null)
  const [loading, setLoading] = useState(true)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  const loadReview = useCallback(async () => {
    const res = await fetch(`${apiUrl}/api/reviews/${id}`, { credentials: "include" })
    if (res.ok) {
      const data = (await res.json()) as { review: Review }
      setReview(data.review)
      if (data.review.answers) {
        const map: Record<string, string> = {}
        data.review.answers.forEach((a) => { map[a.questionId] = a.answer })
        setAnswers(map)
      }
    }
    setLoading(false)
  }, [id])

  useEffect(() => {
    loadReview()
  }, [loadReview])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!review || review.type !== "AI_REVIEW") return
    setSubmitting(true)
    const answersArray = review.questions.map((q) => ({ questionId: q.id, answer: answers[q.id] ?? "" }))
    const res = await fetch(`${apiUrl}/api/reviews/ai/${id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ answers: answersArray }),
    })
    if (res.ok) {
      const data = (await res.json()) as { review: Review }
      setReview(data.review)
    }
    setSubmitting(false)
  }

  if (loading) return <LoadingSpinner />
  if (!review) return <EmptyState title="Review introuvable" description="La review demandée n'existe pas ou a été supprimée." />

  const isCompleted = review.status === "COMPLETED"

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <Link href="/dashboard/reviews" className="flex items-center gap-2 text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>
        <ArrowLeft className="w-4 h-4" /> Retour aux reviews
      </Link>

      <div className="border rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h1 className="text-xl font-bold mb-2">{review.module.title}</h1>
        <div className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{review.module.code}</div>

        {isCompleted ? (
          <div className="flex items-center gap-2 mb-4" style={{ color: "var(--success)" }}>
            <CheckCircle className="w-5 h-5" />
            <span className="font-semibold">Review terminée</span>
            {review.score !== null && (
              <span className="font-bold ml-2">{review.score.toFixed(1)}/20</span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-4" style={{ color: "var(--primary)" }}>
            <Clock className="w-5 h-5" />
            <span className="font-semibold">Review IA en cours</span>
          </div>
        )}

        {review.notes && (
          <div className="text-sm p-4 rounded-xl whitespace-pre-line" style={{ background: "var(--surface-2)", color: "var(--foreground)" }}>
            {review.notes}
          </div>
        )}
      </div>

      {review.type === "AI_REVIEW" && !isCompleted && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {review.questions.map((q) => (
            <div key={q.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <label className="block text-sm font-medium mb-3">{q.question}</label>
              <textarea
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border resize-none"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                rows={4}
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                placeholder="Ta réponse..."
              />
            </div>
          ))}
          <button
            disabled={submitting}
            type="submit"
            className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}
          >
            <Send className="w-4 h-4" /> {submitting ? "Correction..." : "Envoyer les réponses"}
          </button>
        </form>
      )}

      {isCompleted && review.questions && review.answers && (
        <div className="space-y-4">
          {review.questions.map((q) => {
            const answer = (review.answers ?? []).find((a) => a.questionId === q.id)
            return (
              <div key={q.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <div className="font-medium text-sm mb-2">{q.question}</div>
                <div className="text-sm p-3 rounded-xl" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                  {answer?.answer ?? "—"}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
