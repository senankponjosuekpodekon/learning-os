import { EventEmitter } from "node:events"

// Push in-memory des notifications vers les clients SSE connectés.
// Le stream /api/notifications/stream s'abonne ici au lieu de poller la DB
// toutes les 5s par connexion (1 query/5s/client ne scale pas).
// Modèle "ping" : à la création d'une notif on émet un signal, le stream
// refetch les dernières notifs du user depuis la DB (évite de fabriquer des
// objets partiels pour les chemins createMany qui ne retournent pas les rows).
// Limite : multi-instance — une notif créée sur l'instance A n'atteint pas un
// client connecté à B. Le stream garde une réconciliation DB lente (60s) en
// filet de sécurité. Pour du multi-instance strict : pub/sub Redis.
const emitter = new EventEmitter()
emitter.setMaxListeners(0)

export function pingNotifications(userId: string) {
  emitter.emit(`notif:${userId}`)
}

export function pingNotificationsMany(userIds: string[]) {
  for (const id of userIds) pingNotifications(id)
}

export function subscribeToNotifications(userId: string, handler: () => void) {
  const channel = `notif:${userId}`
  emitter.on(channel, handler)
  return () => emitter.off(channel, handler)
}
