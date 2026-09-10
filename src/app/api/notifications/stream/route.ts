import { apiRoute } from "@/lib/api/api-route"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _GET() {
  const session = await safeAuth()
  if (!session) return new Response("Unauthorized", { status: 401 })

  const encoder = new TextEncoder()
  let lastCheck = new Date()

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
      }

      send({ type: "connected", userId: session.user.id })

      const interval = setInterval(async () => {
        try {
          const notifications = await db.notification.findMany({
            where: { userId: session.user.id, createdAt: { gt: lastCheck } },
            orderBy: { createdAt: "asc" },
          })
          if (notifications.length > 0) {
            lastCheck = notifications[notifications.length - 1].createdAt
            send({ type: "notifications", notifications })
          }
        } catch (err) {
          console.error("[SSE_NOTIFICATIONS]", err)
        }
      }, 5000)

      const close = () => {
        clearInterval(interval)
        controller.close()
      }

      // Close after 5 minutes to avoid stale connections
      setTimeout(close, 300000)
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  })
}

export const GET = apiRoute(_GET)
