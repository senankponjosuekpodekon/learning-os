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

// Buffer de replay : un EventSource qui se connecte après le début du
// traitement (ou qui se reconnecte) ne doit pas perdre les événements déjà
// émis. Cap à 50 événements par canal — largement suffisant pour un flux
// de correction.
const MAX_REPLAY_EVENTS = 50
const channelBuffers = new Map<string, SubmissionLiveEvent[]>()

export function emitSubmissionEvent(channel: string, event: SubmissionLiveEvent) {
  const buffer = channelBuffers.get(channel)
  if (buffer) {
    if (buffer.length >= MAX_REPLAY_EVENTS) buffer.shift()
    buffer.push(event)
  } else {
    channelBuffers.set(channel, [event])
  }
  emitter.emit(channel, event)
}

export function subscribeToSubmission(channel: string, handler: (event: SubmissionLiveEvent) => void) {
  // Rejoue les événements déjà émis avant d'abonner au flux live.
  for (const event of channelBuffers.get(channel) ?? []) {
    handler(event)
  }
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
    if (entry.expiresAt < now) {
      channelOwners.delete(channel)
      channelBuffers.delete(channel)
    }
  }
}, 10 * 60_000).unref()
