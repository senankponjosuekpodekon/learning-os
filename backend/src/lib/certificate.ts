// puppeteer-core ≥ 24 est ESM-only : import dynamique (préservé tel quel en CommonJS avec module Node16).
import type { Browser, Page } from "puppeteer-core" with { "resolution-mode": "import" }
import QRCode from "qrcode"
import { db } from "./db"
import { sendCertificateEmail } from "./email"
import { logger } from "./logger"
import { randomBytes } from "node:crypto"
import { escapeHtml } from "./html"

const CHROME_PATH = process.env.CHROME_PATH ?? "/usr/bin/google-chrome"

type CertificateData = {
  name: string
  trackName: string
  domainName: string
  targetJob: string
  gpa: number
  seriousness: number
  completedModules: number
  verificationCode: string
  verificationUrl: string
  issuedAt: string
  qrDataUrl?: string
}

export function buildCertificateHtml(data: CertificateData) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      width: 1123px; height: 794px;
      font-family: 'Georgia', serif;
      background: #0f0f1a;
      color: #e2e8f0;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      position: relative;
      overflow: hidden;
    }
    .border-frame {
      position: absolute; inset: 20px;
      border: 2px solid rgba(99,102,241,0.4);
      border-radius: 16px;
    }
    .border-frame-inner {
      position: absolute; inset: 28px;
      border: 1px solid rgba(99,102,241,0.15);
      border-radius: 12px;
    }
    .orb {
      position: absolute;
      border-radius: 50%;
      filter: blur(80px);
      opacity: 0.12;
    }
    .orb-1 { width: 400px; height: 400px; background: #6366f1; top: -100px; right: -80px; }
    .orb-2 { width: 300px; height: 300px; background: #10b981; bottom: -80px; left: -60px; }

    .content { position: relative; z-index: 10; text-align: center; padding: 40px; max-width: 820px; }

    .logo { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 32px; }
    .logo-icon {
      width: 36px; height: 36px; border-radius: 8px;
      background: #6366f1;
      display: flex; align-items: center; justify-content: center;
      font-size: 18px; font-weight: 900; color: white; font-family: sans-serif;
    }
    .logo-text { font-size: 18px; font-weight: bold; color: #e2e8f0; font-family: sans-serif; letter-spacing: 0.5px; }

    .cert-label {
      font-family: sans-serif; font-size: 11px; letter-spacing: 3px;
      text-transform: uppercase; color: #6366f1; margin-bottom: 12px;
    }
    .cert-title { font-size: 38px; font-weight: bold; color: #f1f5f9; margin-bottom: 6px; line-height: 1.1; }
    .cert-subtitle { font-size: 13px; color: #94a3b8; font-family: sans-serif; margin-bottom: 28px; }

    .recipient-label { font-size: 13px; color: #94a3b8; font-family: sans-serif; margin-bottom: 6px; }
    .recipient-name { font-size: 32px; color: #6366f1; font-style: italic; margin-bottom: 20px; }

    .track-info {
      background: rgba(99,102,241,0.08); border: 1px solid rgba(99,102,241,0.2);
      border-radius: 12px; padding: 16px 32px; display: inline-block; margin-bottom: 28px;
      font-family: sans-serif;
    }
    .track-name { font-size: 16px; font-weight: bold; color: #e2e8f0; margin-bottom: 4px; }
    .track-meta { font-size: 12px; color: #94a3b8; }

    .scores { display: flex; gap: 32px; justify-content: center; margin-bottom: 28px; }
    .score-item { text-align: center; font-family: sans-serif; }
    .score-value { font-size: 28px; font-weight: 900; color: #10b981; }
    .score-label { font-size: 10px; color: #94a3b8; letter-spacing: 1px; text-transform: uppercase; margin-top: 2px; }

    .divider { width: 80px; height: 1px; background: rgba(99,102,241,0.3); margin: 0 auto 24px; }

    .footer { display: flex; justify-content: space-between; align-items: flex-end; width: 100%; font-family: sans-serif; gap: 24px; }
    .verification { text-align: left; }
    .verification-label { font-size: 9px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
    .verification-code { font-size: 12px; color: #6366f1; font-family: monospace; margin-top: 2px; }
    .qr {
      text-align: center;
    }
    .qr img {
      width: 96px; height: 96px;
      background: #fff;
      border-radius: 12px;
      padding: 6px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.25);
    }
    .qr-url {
      font-size: 8px;
      color: #94a3b8;
      margin-top: 6px;
      max-width: 120px;
      word-break: break-all;
    }
    .issue-date { text-align: right; }
    .issue-label { font-size: 9px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
    .issue-value { font-size: 12px; color: #94a3b8; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="orb orb-1"></div>
  <div class="orb orb-2"></div>
  <div class="border-frame"></div>
  <div class="border-frame-inner"></div>

  <div class="content">
    <div class="logo">
      <div class="logo-icon">L</div>
      <div class="logo-text">Learning OS</div>
    </div>

    <div class="cert-label">Certificat de complétion</div>
    <div class="cert-title">Reconversion Professionnelle</div>
    <div class="cert-subtitle">${escapeHtml(data.domainName)}</div>

    <div class="divider"></div>

    <div class="recipient-label">Ce certificat est décerné à</div>
    <div class="recipient-name">${escapeHtml(data.name)}</div>

    <div class="track-info">
      <div class="track-name">${escapeHtml(data.trackName)}</div>
      <div class="track-meta">Métier visé : ${escapeHtml(data.targetJob)} · ${Number(data.completedModules)} modules validés</div>
    </div>

    <div class="scores">
      <div class="score-item">
        <div class="score-value">${data.gpa.toFixed(1)}</div>
        <div class="score-label">GPA / 20</div>
      </div>
      <div class="score-item" style="color: rgba(99,102,241,0.3)">
        <div class="score-value" style="color: rgba(99,102,241,0.3); font-size: 24px">|</div>
      </div>
      <div class="score-item">
        <div class="score-value" style="color: #6366f1">${Number(data.seriousness)}</div>
        <div class="score-label">Score Sérieux</div>
      </div>
      <div class="score-item" style="color: rgba(99,102,241,0.3)">
        <div class="score-value" style="color: rgba(99,102,241,0.3); font-size: 24px">|</div>
      </div>
      <div class="score-item">
        <div class="score-value" style="color: #f59e0b">${Number(data.completedModules)}</div>
        <div class="score-label">Modules validés</div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="footer">
      <div class="verification">
        <div class="verification-label">Code de vérification</div>
        <div class="verification-code">${escapeHtml(data.verificationCode)}</div>
      </div>
      ${data.qrDataUrl ? `
        <div class="qr">
          <div class="verification-label">Scan pour vérifier</div>
          <img src="${escapeHtml(data.qrDataUrl)}" alt="QR Code" />
          <div class="qr-url">${escapeHtml(data.verificationUrl)}</div>
        </div>
      ` : ""}
      <div class="issue-date">
        <div class="issue-label">Émis le</div>
        <div class="issue-value">${escapeHtml(data.issuedAt)}</div>
      </div>
    </div>
  </div>
</body>
</html>`
}

let browserPromise: Promise<Browser> | null = null

async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const existing = await browserPromise.catch(() => null)
    if (existing?.connected !== false) return browserPromise
    // Browser mort (crash Chromium) : on relance une nouvelle instance
    // au lieu d'échouer jusqu'au prochain restart.
    browserPromise = null
  }
  const { default: puppeteer } = await import("puppeteer-core")
  browserPromise = puppeteer.launch({
    executablePath: CHROME_PATH,
    // Le sandbox Chromium exige un conteneur non-root avec user namespaces/seccomp adaptés (CHROMIUM_SANDBOX=true).
    // Par défaut on garde --no-sandbox, compensé par : HTML échappé, JavaScript coupé, réseau bloqué (voir generateCertificatePdf).
    args: [
      ...(process.env.CHROMIUM_SANDBOX === "true" ? [] : ["--no-sandbox", "--disable-setuid-sandbox"]),
      "--disable-dev-shm-usage",
    ],
    headless: true,
  })
  const browser = await browserPromise.catch((err) => {
    browserPromise = null
    throw err
  })
  return browser
}

async function withPage<T>(fn: (page: Page) => Promise<T>): Promise<T> {
  let page: Page | null = null
  try {
    const browser = await getBrowser()
    page = await browser.newPage()
    return await fn(page)
  } catch (err) {
    // Échec possible d'un browser déconnecté : reset pour réessai au prochain appel.
    const current = await browserPromise?.catch(() => null)
    if (current && !current.connected) browserPromise = null
    throw err
  } finally {
    await page?.close().catch(() => null)
  }
}

export async function closeCertificateBrowser() {
  if (browserPromise) {
    const browser = await browserPromise.catch(() => null)
    browserPromise = null
    if (browser) await browser.close()
  }
}

export async function generateCertificatePdf(data: CertificateData): Promise<Buffer> {
  const qrDataUrl = await QRCode.toDataURL(data.verificationUrl, {
    margin: 1,
    color: { dark: "#0f0f1a", light: "#ffffffff" },
  })

  const html = buildCertificateHtml({ ...data, qrDataUrl })

  const pdfBuffer = await withPage(async (page) => {
    // Défense en profondeur : le gabarit n'a besoin ni de JavaScript ni du réseau (QR en data: URL).
    // Même si un champ échappait à l'échappement, il ne pourrait ni s'exécuter ni joindre un service interne.
    await page.setJavaScriptEnabled(false)
    await page.setRequestInterception(true)
    page.on("request", (request) => {
      const url = request.url()
      if (url.startsWith("data:") || url === "about:blank") void request.continue()
      else void request.abort()
    })
    await page.setContent(html, { waitUntil: "load" })
    return await page.pdf({
      width: "1123px",
      height: "794px",
      printBackground: true,
    })
  })

  return Buffer.from(pdfBuffer)
}

export async function issueCertificate({
  userId,
  trackId,
  enrollmentId,
  finalGpa,
  seriousnessScore,
  completedModules,
}: {
  userId: string
  trackId: string
  enrollmentId: string
  finalGpa: number
  seriousnessScore: number
  completedModules: number
}) {
  const existing = await db.certificate.findFirst({
    where: { userId, trackId },
  })
  if (existing) return existing

  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) throw new Error("Utilisateur introuvable.")

  const track = await db.track.findUnique({
    where: { id: trackId },
    include: { domain: true },
  })
  if (!track) throw new Error("Track introuvable.")

  const verificationCode = `LOS-${randomBytes(4).toString("hex").toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`
  const publicVerifyUrl = `${process.env.APP_URL ?? "https://learning-os.com"}/verify/${verificationCode}`
  const issuedAt = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })

  const certificate = await db.certificate.create({
    data: {
      userId,
      trackId,
      enrollmentId,
      verificationCode,
      certificateUrl: `/api/certificate/${verificationCode}`,
      finalGpa,
      seriousnessScore,
    },
  })

  // Le PDF n'est pas pré-généré : il est rendu à la demande par GET /:code
  // (la génération précédente produisait un buffer jamais persisté — gaspillage CPU).

  if (user.email) {
    void sendCertificateEmail({
      to: user.email,
      name: user.name ?? `${user.firstName} ${user.lastName}`,
      trackName: track.name,
      gpa: finalGpa,
      pdfUrl: certificate.certificateUrl,
      verificationCode,
      userId,
    }).catch((err) => logger.error("[CERTIFICATE_EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }))
  }

  return certificate
}
