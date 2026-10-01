import { EventEmitter } from "node:events"

export type SubmissionLiveEvent =
  | { type: "CONNECTED" }
  | { type: "START"; message?: string }
  | { type: "CHECK_START"; name: string }
  | { type: "CHECK_RESULT"; name: string; passed: boolean; feedback: string; points: number }
  | { type: "SCRIPT_START"; name: string }
  | { type: "SCRIPT_RESULT"; name: string; passed: boolean; feedback: string; weight?: number; durationMs?: number }
  | { type: "AI_REVIEW"; message: string }
  | {
      type: "COMPLETE"
      passed: boolean
      score: number
      gpa: number
      deadlineMissed: boolean
      message: string
      details?: unknown
      scriptResults?: unknown
      aiReview?: string | null
    }
  | { type: "ERROR"; message: string }

const emitter = new EventEmitter()
emitter.setMaxListeners(0)

export function emitSubmissionEvent(channel: string, event: SubmissionLiveEvent) {
  emitter.emit(channel, event)
}

export function subscribeToSubmission(channel: string, handler: (event: SubmissionLiveEvent) => void) {
  emitter.on(channel, handler)
  return () => emitter.off(channel, handler)
}

// ── Propriété des canaux ──────────────────────────────────────────────────────
// Le requestId est fourni par le client — on enregistre son propriétaire à la
// création de la soumission pour empêcher un tiers d'écouter le flux /live.
const CHANNEL_TTL_MS = 30 * 60_000
const channelOwners = new Map<string, { userId: string; expiresAt: number }>()

export function registerChannelOwner(channel: string, userId: string) {
  channelOwners.set(channel, { userId, expiresAt: Date.now() + CHANNEL_TTL_MS })
}

export function getChannelOwner(channel: string): string | undefined {
  const entry = channelOwners.get(channel)
  if (!entry) return undefined
  if (entry.expiresAt < Date.now()) {
    channelOwners.delete(channel)
    return undefined
  }
  return entry.userId
}

setInterval(() => {
  const now = Date.now()
  for (const [channel, entry] of channelOwners) {
    if (entry.expiresAt < now) channelOwners.delete(channel)
  }
}, 10 * 60_000).unref()
