import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ConditionalNav from "./ConditionalNav";
import KeepAlive from "./KeepAlive";
import UserHydrator from "@/components/UserHydrator";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import ThemeProvider from "@/components/ThemeProvider";
import SkipToContent from "@/components/SkipToContent";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getLocale, getTranslations } from "next-intl/server";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("site")
  return {
    title: {
      default: t("title_default"),
      template: t("title_template"),
    },
    description: t("description"),
    manifest: "/manifest.json",
    keywords: t("keywords").split(",").map((k: string) => k.trim()),
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
    },
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale()
  const messages = await getMessages()
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {/* Script bloquant : applique data-theme avant le premier paint (évite le flash dark→light) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){document.documentElement.setAttribute('data-theme','dark')}})()`,
          }}
        />
        <NextIntlClientProvider messages={messages} locale={locale}>
          <ThemeProvider>
            <SkipToContent />
            <ServiceWorkerRegister />
            <KeepAlive />
            <UserHydrator />
            <ConditionalNav />
            <main id="main-content" className="flex-1">
              {children}
            </main>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
