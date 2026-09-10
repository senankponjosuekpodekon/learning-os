import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import "./globals.css";

// Force dynamic rendering globally so the build never queries the database
// before migrations run at container start.
export const dynamic = "force-dynamic"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Learning OS — Plateforme de Reconversion Professionnelle",
    template: "%s | Learning OS",
  },
  description:
    "Reconvertis-toi vers un métier d'avenir grâce à des parcours rigoureux, validés par l'industrie, avec correction automatique et certification vérifiable.",
  keywords: ["formation", "reconversion", "e-learning", "certification", "compétences"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
