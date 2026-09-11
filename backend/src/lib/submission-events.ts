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
