import Link from "next/link"

export default function Home() {
  return (
    <main style={{ maxWidth: 720, margin: "80px auto", textAlign: "center" }}>
      <h1>Learning OS</h1>
      <p>Séparation front / back opérationnelle.</p>
      <Link href="/auth/login" style={{ display: "inline-block", marginTop: 24 }}>
        Se connecter
      </Link>
    </main>
  )
}
