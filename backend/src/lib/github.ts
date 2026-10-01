// Headers communs pour les appels à l'API GitHub.
// GITHUB_TOKEN (optionnel) fait passer la limite de 60 req/h/IP à 5000/h —
// fortement recommandé en prod (IP de sortie partagée sur Render → faux négatifs).
export function githubApiHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": "learning-os-moulinette",
    Accept: "application/vnd.github+json",
  }
  const token = process.env.GITHUB_TOKEN
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}
