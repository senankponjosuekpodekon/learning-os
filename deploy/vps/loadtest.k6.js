// Test de charge léger (k6 : https://k6.io). Cible la préproduction, JAMAIS la production.
// Usage : k6 run -e BASE_URL=https://api-staging.example.com deploy/vps/loadtest.k6.js
import http from "k6/http"
import { check, sleep } from "k6"

export const options = {
  stages: [
    { duration: "1m", target: 20 },
    { duration: "3m", target: 50 },
    { duration: "1m", target: 0 },
  ],
  thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<800"] },
}

const BASE = __ENV.BASE_URL

export default function () {
  const health = http.get(`${BASE}/health`)
  check(health, { "health 200": (r) => r.status === 200 })
  const tracks = http.get(`${BASE}/api/catalog/tracks`)
  check(tracks, { "catalogue < 500": (r) => r.status < 500 })
  sleep(1)
}
