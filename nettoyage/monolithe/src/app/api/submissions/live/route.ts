import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { subscribeToSubmission } from "@/lib/submission-events"

async function _GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const channel = searchParams.get("requestId")

  if (!channel) {
    return NextResponse.json({ error: "requestId requis" }, { status: 400 })
  }

  let unsubscribe: (() => void) | null = null

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder()
      const send = (event: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`))
        } catch {
          unsubscribe?.()
          unsubscribe = null
        }
      }

      unsubscribe = subscribeToSubmission(channel, (event) => send(event))
      send({ type: "CONNECTED" })
    },
    cancel() {
      unsubscribe?.()
      unsubscribe = null
    },
  })

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  })
}

export const GET = apiRoute(_GET)
