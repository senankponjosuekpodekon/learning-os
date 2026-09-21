"use client"

export default function SkipToContent() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:text-white focus:font-medium"
      style={{ background: "var(--primary)" }}
    >
      Aller au contenu
    </a>
  )
}
