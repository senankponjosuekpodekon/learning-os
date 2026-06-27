import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import puppeteer from "puppeteer-core"
import { randomBytes } from "crypto"

const CHROME_PATH = process.env.CHROME_PATH ?? "/usr/bin/google-chrome"

function buildCertificateHtml(data: {
  name: string
  trackName: string
  domainName: string
  targetJob: string
  gpa: number
  seriousness: number
  completedModules: number
  verificationCode: string
  issuedAt: string
}) {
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
    /* Bordure décorative */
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
    /* Fond ornemental */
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

    .footer { display: flex; justify-content: space-between; align-items: flex-end; width: 100%; font-family: sans-serif; }
    .verification { text-align: left; }
    .verification-label { font-size: 9px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
    .verification-code { font-size: 12px; color: #6366f1; font-family: monospace; margin-top: 2px; }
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
    <div class="cert-subtitle">${data.domainName}</div>

    <div class="divider"></div>

    <div class="recipient-label">Ce certificat est décerné à</div>
    <div class="recipient-name">${data.name}</div>

    <div class="track-info">
      <div class="track-name">${data.trackName}</div>
      <div class="track-meta">Métier visé : ${data.targetJob} · ${data.completedModules} modules validés</div>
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
        <div class="score-value" style="color: #6366f1">${data.seriousness}</div>
        <div class="score-label">Score Sérieux</div>
      </div>
      <div class="score-item" style="color: rgba(99,102,241,0.3)">
        <div class="score-value" style="color: rgba(99,102,241,0.3); font-size: 24px">|</div>
      </div>
      <div class="score-item">
        <div class="score-value" style="color: #f59e0b">${data.completedModules}</div>
        <div class="score-label">Modules validés</div>
      </div>
    </div>

    <div class="divider"></div>

    <div class="footer">
      <div class="verification">
        <div class="verification-label">Code de vérification</div>
        <div class="verification-code">${data.verificationCode}</div>
      </div>
      <div class="issue-date">
        <div class="issue-label">Émis le</div>
        <div class="issue-value">${data.issuedAt}</div>
      </div>
    </div>
  </div>
</body>
</html>`
}

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id, isActive: true },
      include: {
        track: { include: { domain: true } },
        gpa: true,
        seriousnessScore: true,
        moduleProgresses: { where: { status: "COMPLETED" } },
      },
    })

    if (!enrollment) return NextResponse.json({ error: "Aucun parcours actif." }, { status: 404 })

    const gpa = enrollment.gpa?.value ?? 0
    if (gpa < enrollment.track.minGpaForCert) {
      return NextResponse.json({ error: `GPA insuffisant. Minimum requis : ${enrollment.track.minGpaForCert}` }, { status: 403 })
    }

    // Vérifier si un certificat existe déjà
    const existing = await db.certificate.findFirst({
      where: { userId: session.user.id, trackId: enrollment.trackId },
    })
    if (existing) {
      return NextResponse.redirect(existing.pdfUrl)
    }

    const user = await db.user.findUnique({ where: { id: session.user.id } })
    if (!user) return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 })

    const verificationCode = `LOS-${randomBytes(4).toString("hex").toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`
    const issuedAt = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })

    const html = buildCertificateHtml({
      name: user.name ?? `${user.firstName} ${user.lastName}`,
      trackName: enrollment.track.name,
      domainName: enrollment.track.domain.name,
      targetJob: enrollment.track.targetJob,
      gpa,
      seriousness: enrollment.seriousnessScore?.total ?? 100,
      completedModules: enrollment.moduleProgresses.length,
      verificationCode,
      issuedAt,
    })

    // Générer le PDF avec Puppeteer
    const browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
      headless: true,
    })

    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: "load" })
    const pdfBuffer = await page.pdf({
      width: "1123px",
      height: "794px",
      printBackground: true,
    })
    await browser.close()

    // TODO Phase 2 : upload pdfBuffer vers Cloudflare R2 / S3 et stocker l'URL
    // Pour Phase 1 : on sauvegarde en base avec une URL placeholder
    const pdfUrl = `/api/certificate/${verificationCode}`

    await db.certificate.create({
      data: {
        userId: session.user.id,
        trackId: enrollment.trackId,
        verificationCode,
        pdfUrl,
        finalGpa: gpa,
        seriousnessTotal: enrollment.seriousnessScore?.total ?? 100,
      },
    })

    // Retourner le PDF directement
    return new NextResponse(Buffer.from(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="certificat-learning-os-${verificationCode}.pdf"`,
      },
    })
  } catch (err) {
    console.error("[CERTIFICATE_ERROR]", err)
    return NextResponse.json({ error: "Erreur lors de la génération." }, { status: 500 })
  }
}
