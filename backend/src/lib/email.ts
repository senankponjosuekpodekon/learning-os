import { Resend } from "resend"
import { db } from "./db"
import { logger } from "./logger"
import { escapeHtml as esc } from "./html"

const FROM = process.env.EMAIL_FROM ?? "Learning OS <noreply@learning-os.io>"
const APP_URL = process.env.APP_URL ?? "http://localhost:3000"

function getResend(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null
  return new Resend(process.env.RESEND_API_KEY)
}

type SendResult = { success: boolean; error?: string }

type SendPayload = {
  to: string
  subject: string
  html: string
  template: string
  userId?: string
}

type EmailEventStatus = "SENT" | "FAILED" | "SKIPPED"

async function logEmailEvent(payload: {
  to: string
  subject: string
  template: string
  status: EmailEventStatus
  error?: string
  userId?: string
}) {
  try {
    await db.emailEvent.create({
      data: {
        email: payload.to,
        subject: payload.subject,
        template: payload.template,
        status: payload.status,
        error: payload.error,
        userId: payload.userId,
      },
    })
  } catch (err) {
    logger.error("[EMAIL_EVENT_LOG_ERROR]", { error: err instanceof Error ? err.message : String(err) })
  }
}

async function send({ to, subject, html, template, userId }: SendPayload): Promise<SendResult> {
  const resend = getResend()
  if (!resend) {
    logger.warn("[EMAIL] RESEND_API_KEY manquante — email non envoyé", { subject })
    await logEmailEvent({ to, subject, template, status: "SKIPPED", error: "RESEND_API_KEY manquante", userId })
    return { success: false, error: "RESEND_API_KEY manquante" }
  }
  try {
    await resend.emails.send({ from: FROM, to, subject, html })
    await logEmailEvent({ to, subject, template, status: "SENT", userId })
    return { success: true }
  } catch (err) {
    logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) })
    const errorMessage = err instanceof Error ? err.message : String(err)
    await logEmailEvent({ to, subject, template, status: "FAILED", error: errorMessage, userId })
    return { success: false, error: errorMessage }
  }
}

// ─── Templates ────────────────────────────────────────────────────────────────

function layout(content: string): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Learning OS</title></head>
<body style="margin:0;padding:0;background:#0f0f1a;font-family:'Segoe UI',Arial,sans-serif;color:#e2e8f0;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f1a;padding:40px 20px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#1a1a2e;border-radius:16px;border:1px solid #2d2d44;overflow:hidden;max-width:600px;width:100%;">
        <tr><td style="background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:32px 40px;text-align:center;">
          <div style="font-size:24px;font-weight:800;color:white;letter-spacing:-0.5px;">Learning OS</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.7);margin-top:4px;">Plateforme de reconversion professionnelle</div>
        </td></tr>
        <tr><td style="padding:40px;">
          ${content}
        </td></tr>
        <tr><td style="padding:24px 40px;border-top:1px solid #2d2d44;text-align:center;">
          <p style="margin:0;font-size:12px;color:#64748b;">© 2026 Learning OS — <a href="${APP_URL}" style="color:#6366f1;text-decoration:none;">${APP_URL.replace("https://", "").replace("http://", "")}</a></p>
          <p style="margin:8px 0 0;font-size:11px;color:#475569;">Tu reçois cet email car tu es inscrit sur Learning OS.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`
}

/** Accepte uniquement un chemin relatif (résolu sur APP_URL) ou une URL http(s) vers APP_URL ; sinon null. */
function safeLink(link: string): string | null {
  try {
    const base = new URL(APP_URL)
    const target = new URL(link, base)
    if (!["http:", "https:"].includes(target.protocol)) return null
    if (target.origin !== base.origin) return null
    return target.toString()
  } catch {
    return null
  }
}

function btn(text: string, url: string): string {
  return `<div style="text-align:center;margin:28px 0;">
    <a href="${esc(url)}" style="display:inline-block;background:#6366f1;color:white;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:600;font-size:15px;">${text}</a>
  </div>`
}

function h1(text: string): string {
  return `<h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#f1f5f9;">${text}</h1>`
}

function p(text: string): string {
  return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#cbd5e1;">${text}</p>`
}

function badge(text: string, color = "#6366f1"): string {
  return `<span style="display:inline-block;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:600;background:${color}22;color:${color};border:1px solid ${color}44;">${text}</span>`
}

// ─── Emails métier ────────────────────────────────────────────────────────────

export async function sendPasswordResetEmail(opts: {
  to: string
  name: string | null
  resetUrl: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Réinitialisation mot de passe", "#6366f1")}
    <br/><br/>
    ${h1(`Réinitialise ton mot de passe`)}
    ${p(`Bonjour ${esc(opts.name ?? "")}, tu as demandé à réinitialiser ton mot de passe Learning OS. Clique sur le bouton ci-dessous pour choisir un nouveau mot de passe.`)}
    ${p(`<strong style="color:#f1f5f9;">Ce lien est valable 1 heure.</strong>`)}
    ${btn("Réinitialiser mon mot de passe →", opts.resetUrl)}
    ${p(`Si tu n'es pas à l'origine de cette demande, tu peux ignorer cet email.`)}
  `)
  return send({
    to: opts.to,
    subject: "Réinitialisation de ton mot de passe Learning OS",
    html,
    template: "password_reset",
    userId: opts.userId,
  })
}

export async function sendWelcomeEmail(opts: {
  to: string
  name: string
  trackName: string
  firstModuleTitle: string
  firstModuleCode: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${h1(`Bienvenue sur Learning OS, ${esc(opts.name)} ! 🎉`)}
    ${p(`Tu es maintenant inscrit(e) sur le parcours <strong style="color:#f1f5f9;">${esc(opts.trackName)}</strong>. Ton premier module est débloqué et t'attend.`)}
    <div style="background:#0f0f1a;border:1px solid #2d2d44;border-radius:12px;padding:20px;margin:20px 0;">
      <div style="font-size:11px;font-family:monospace;color:#6366f1;margin-bottom:6px;">${esc(opts.firstModuleCode)}</div>
      <div style="font-size:16px;font-weight:600;color:#f1f5f9;">${esc(opts.firstModuleTitle)}</div>
      <div style="font-size:13px;color:#64748b;margin-top:4px;">Deadline : 22h42 chaque soir</div>
    </div>
    ${btn("Commencer le module →", `${APP_URL}/dashboard/module/${encodeURIComponent(opts.firstModuleCode)}`)}
    ${p(`<em style="color:#64748b;">Rappel : la deadline est fixée à 22h42. Chaque soumission en retard impacte ton score de sérieux.</em>`)}
  `)
  return send({
    to: opts.to,
    subject: `Bienvenue ! Ton parcours ${opts.trackName} commence maintenant`,
    html,
    template: "welcome",
    userId: opts.userId,
  })
}

export async function sendModuleUnlockedEmail(opts: {
  to: string
  name: string
  moduleTitle: string
  moduleCode: string
  deadlineStr: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Nouveau module débloqué", "#10b981")}
    <br/><br/>
    ${h1(`${esc(opts.moduleTitle)}`)}
    ${p(`Félicitations ${esc(opts.name)} ! Tu as validé le module précédent. Le prochain est maintenant disponible.`)}
    <div style="background:#0f0f1a;border:1px solid #10b98133;border-radius:12px;padding:20px;margin:20px 0;">
      <div style="font-size:11px;font-family:monospace;color:#10b981;margin-bottom:6px;">${esc(opts.moduleCode)}</div>
      <div style="font-size:16px;font-weight:600;color:#f1f5f9;">${esc(opts.moduleTitle)}</div>
      <div style="font-size:13px;color:#64748b;margin-top:6px;">⏰ Deadline : ${esc(opts.deadlineStr)} à 22h42</div>
    </div>
    ${btn("Accéder au module →", `${APP_URL}/dashboard/module/${encodeURIComponent(opts.moduleCode)}`)}
  `)
  return send({
    to: opts.to,
    subject: `🔓 Nouveau module débloqué : ${opts.moduleTitle}`,
    html,
    template: "module_unlocked",
    userId: opts.userId,
  })
}

export async function sendDeadlineReminderEmail(opts: {
  to: string
  name: string
  moduleTitle: string
  moduleCode: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Rappel deadline", "#f59e0b")}
    <br/><br/>
    ${h1(`⏰ Deadline ce soir à 22h42`)}
    ${p(`Hey ${esc(opts.name)}, n'oublie pas de soumettre ton travail pour <strong style="color:#f1f5f9;">${esc(opts.moduleTitle)}</strong> avant ce soir 22h42.`)}
    ${p(`Passé cette heure, une tentative manquée sera comptée dans ton score de sérieux.`)}
    ${btn("Soumettre maintenant →", `${APP_URL}/dashboard/module/${encodeURIComponent(opts.moduleCode)}`)}
    ${p(`<em style="color:#64748b;">Si tu as déjà soumis, ignore cet email.</em>`)}
  `)
  return send({
    to: opts.to,
    subject: `⏰ Deadline ce soir 22h42 — ${opts.moduleTitle}`,
    html,
    template: "deadline_reminder",
    userId: opts.userId,
  })
}

export async function sendSubmissionResultEmail(opts: {
  to: string
  name: string
  moduleTitle: string
  moduleCode: string
  score: number
  passed: boolean
  gpa: number
  userId?: string
}): Promise<SendResult> {
  const scoreColor = opts.passed ? "#10b981" : "#ef4444"
  const html = layout(`
    ${badge(opts.passed ? "Module validé ✓" : "Module échoué", scoreColor)}
    <br/><br/>
    ${h1(opts.passed ? `Bravo ${esc(opts.name)} ! 🎉` : `Tentative échouée`)}
    ${p(`Résultat pour <strong style="color:#f1f5f9;">${esc(opts.moduleTitle)}</strong> :`)}
    <div style="background:#0f0f1a;border:1px solid ${scoreColor}33;border-radius:12px;padding:24px;margin:20px 0;text-align:center;">
      <div style="font-size:48px;font-weight:800;color:${scoreColor};">${opts.score}/20</div>
      <div style="font-size:13px;color:#64748b;margin-top:8px;">GPA mis à jour : <strong style="color:#f1f5f9;">${opts.gpa.toFixed(1)}/20</strong></div>
    </div>
    ${opts.passed
      ? p(`Le module suivant est maintenant débloqué. Continue sur ta lancée !`)
      : p(`Ne te décourage pas — relis le sujet, corrige les points signalés et re-soumet avant la prochaine deadline.`)
    }
    ${btn(opts.passed ? "Continuer le parcours →" : "Re-soumettre →", `${APP_URL}/dashboard/module/${encodeURIComponent(opts.moduleCode)}`)}
  `)
  return send({
    to: opts.to,
    subject: opts.passed
      ? `✅ ${opts.moduleTitle} validé — ${opts.score}/20`
      : `❌ ${opts.moduleTitle} — tentative échouée (${opts.score}/20)`,
    html,
    template: "submission_result",
    userId: opts.userId,
  })
}

export async function sendNotificationEmail(opts: {
  to: string
  name: string | null
  title: string
  message?: string | null
  link?: string | null
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Nouvelle notification", "#6366f1")}
    <br/><br/>
    ${h1(esc(opts.title))}
    ${opts.message ? p(esc(opts.message)) : ""}
    ${opts.link && safeLink(opts.link) ? btn("Voir la notification →", safeLink(opts.link) as string) : ""}
    ${p(`<em style="color:#64748b;">Tu peux aussi consulter toutes tes notifications sur ton dashboard.</em>`)}
  `)
  return send({
    to: opts.to,
    subject: opts.title,
    html,
    template: "notification",
    userId: opts.userId,
  })
}

export async function sendCertificateEmail(opts: {
  to: string
  name: string
  trackName: string
  gpa: number
  pdfUrl: string
  verificationCode: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Certificat émis 🏆", "#f59e0b")}
    <br/><br/>
    ${h1(`Félicitations ${esc(opts.name)} !`)}
    ${p(`Tu as terminé le parcours <strong style="color:#f1f5f9;">${esc(opts.trackName)}</strong> avec un GPA de <strong style="color:#10b981;">${opts.gpa.toFixed(1)}/20</strong>. Ton certificat officiel est prêt.`)}
    <div style="background:#0f0f1a;border:1px solid #f59e0b33;border-radius:12px;padding:24px;margin:20px 0;text-align:center;">
      <div style="font-size:13px;color:#64748b;margin-bottom:8px;">Code de vérification</div>
      <div style="font-size:18px;font-family:monospace;font-weight:700;color:#f59e0b;letter-spacing:2px;">${esc(opts.verificationCode)}</div>
      <div style="font-size:12px;color:#475569;margin-top:8px;">Vérifiable sur ${APP_URL}/verify/${encodeURIComponent(opts.verificationCode)}</div>
    </div>
    ${btn("Télécharger mon certificat PDF →", opts.pdfUrl)}
  `)
  return send({
    to: opts.to,
    subject: `🏆 Ton certificat Learning OS est prêt — ${opts.trackName}`,
    html,
    template: "certificate",
    userId: opts.userId,
  })
}

export async function sendEmailVerificationEmail(opts: {
  to: string
  name: string | null
  verifyUrl: string
  userId?: string
}): Promise<SendResult> {
  const html = layout(`
    ${badge("Vérification de ton email", "#10b981")}
    <br/><br/>
    ${h1("Confirme ton adresse email")}
    ${p(`Bonjour ${esc(opts.name ?? "")}, confirme que cette adresse t'appartient pour sécuriser ton compte Learning OS.`)}
    ${p(`<strong style="color:#f1f5f9;">Ce lien est valable 48 heures.</strong>`)}
    ${btn("Confirmer mon email →", opts.verifyUrl)}
    ${p(`Si tu n'as pas créé de compte, tu peux ignorer cet email.`)}
  `)
  return send({
    to: opts.to,
    subject: "Confirme ton email Learning OS",
    html,
    template: "email-verification",
    userId: opts.userId,
  })
}
