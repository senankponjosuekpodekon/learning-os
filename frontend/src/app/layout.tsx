import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ConditionalNav from "./ConditionalNav";
import KeepAlive from "./KeepAlive";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import ThemeProvider from "@/components/ThemeProvider";
import SkipToContent from "@/components/SkipToContent";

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
  manifest: "/manifest.json",
  keywords: ["formation", "reconversion", "e-learning", "certification", "compétences"],
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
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
        <ThemeProvider>
          <SkipToContent />
          <ServiceWorkerRegister />
          <KeepAlive />
          <ConditionalNav />
          <main id="main-content" className="flex-1">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
