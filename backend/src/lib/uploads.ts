import fs from "node:fs/promises"
import path from "node:path"
import { s3, uploadFileToS3, downloadFileFromS3, deletePrefixFromS3 } from "./s3"

// Les uploads ne sont jamais servis publiquement : l'URL exposée est une route
// API authentifiée (/api/uploads/file/:ownerId/:filename). En S3 le fichier est
// privé (pas de public-read) ; en local il vit sous uploads/<userId>/ et n'est
// accessible que via cette même route.

export const UPLOAD_ROUTE_PREFIX = "/api/uploads/file/"

const LOCAL_UPLOADS_DIR = "uploads"

// Extensions autorisées — la validation MIME seule est spoofable (le client
// fournit file.mimetype). La vérification magic-bytes est faite à l'upload.
const ALLOWED_EXTENSIONS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp", ".doc", ".docx", ".txt", ".md", ".zip"])

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
  ".md": "text/plain",
  ".zip": "application/zip",
}

const ALLOWED_MIMETYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed",
])

// Magic bytes des formats binaires acceptés — empêche un .html renommé en .pdf
// d'être stocké puis servi (XSS stocké sur le domaine API).
const MAGIC_SIGNATURES: { ext: RegExp; bytes: number[] }[] = [
  { ext: /\.pdf$/i, bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { ext: /\.png$/i, bytes: [0x89, 0x50, 0x4e, 0x47] }, // ‰PNG
  { ext: /\.jpe?g$/i, bytes: [0xff, 0xd8, 0xff] }, // JPEG SOI
  { ext: /\.docx$/i, bytes: [0x50, 0x4b, 0x03, 0x04] }, // PK (zip container)
  { ext: /\.doc$/i, bytes: [0xd0, 0xcf, 0x11, 0xe0] }, // OLE2
  { ext: /\.zip$/i, bytes: [0x50, 0x4b] }, // PK
]

function hasValidMagicBytes(filename: string, buffer: Buffer): boolean {
  // .webp = RIFF....WEBP (signature à deux endroits)
  if (/\.webp$/i.test(filename)) {
    return (
      buffer.length >= 12 &&
      buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    )
  }
  // Texte brut : pas de signature, on refuse seulement les fichiers avec
  // beaucoup de null bytes (binaire déguisé en .txt/.md).
  if (/\.(txt|md)$/i.test(filename)) {
    let nullBytes = 0
    for (let i = 0; i < Math.min(buffer.length, 4096); i++) {
      if (buffer[i] === 0) nullBytes++
    }
    return nullBytes === 0
  }
  const sig = MAGIC_SIGNATURES.find((s) => s.ext.test(filename))
  if (!sig) return false
  return sig.bytes.every((b, i) => buffer[i] === b)
}

export function validateUpload(originalName: string, mimetype: string, buffer: Buffer): { ok: true } | { ok: false; reason: string } {
  const ext = path.extname(originalName).toLowerCase()
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, reason: `Extension "${ext || "inconnue"}" non autorisée.` }
  }
  if (!ALLOWED_MIMETYPES.has(mimetype) && ext !== ".txt" && ext !== ".md") {
    return { ok: false, reason: "Type de fichier non autorisé." }
  }
  if (buffer.length === 0) return { ok: false, reason: "Fichier vide." }
  if (!hasValidMagicBytes(originalName, buffer)) {
    return { ok: false, reason: "Le contenu du fichier ne correspond pas à son extension." }
  }
  return { ok: true }
}

export function safeUploadFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase()
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`
}

/** Stocke le buffer sous la clé `<ownerId>/<filename>` (S3 ou disque local). */
export async function storeUpload(ownerId: string, filename: string, buffer: Buffer, contentType: string): Promise<void> {
  if (s3) {
    await uploadFileToS3(`uploads/${ownerId}/${filename}`, buffer, contentType)
    return
  }
  const dir = path.join(LOCAL_UPLOADS_DIR, ownerId)
  await fs.mkdir(dir, { recursive: true })
  await fs.writeFile(path.join(dir, filename), buffer)
}

/** URL publique API de l'upload — la route vérifie l'autorisation. */
export function uploadPublicUrl(ownerId: string, filename: string, reqOrigin: string): string {
  return `${reqOrigin}${UPLOAD_ROUTE_PREFIX}${ownerId}/${filename}`
}

/** Reconnaît une URL produite par uploadPublicUrl et en extrait la clé. */
export function parseUploadUrl(url: string): { ownerId: string; filename: string } | null {
  try {
    const parsed = new URL(url)
    if (!["http:", "https:"].includes(parsed.protocol)) return null
    if (!parsed.pathname.startsWith(UPLOAD_ROUTE_PREFIX)) return null
    const rest = parsed.pathname.slice(UPLOAD_ROUTE_PREFIX.length)
    const idx = rest.indexOf("/")
    if (idx <= 0 || idx === rest.length - 1) return null
    const ownerId = decodeURIComponent(rest.slice(0, idx))
    const filename = decodeURIComponent(rest.slice(idx + 1))
    if (!ownerId || !filename || filename.includes("/") || filename.includes("..")) return null
    return { ownerId, filename }
  } catch {
    return null
  }
}

/** Lit un upload directement depuis le stockage (S3 privé ou disque local). */
export async function getUploadBuffer(
  ownerId: string,
  filename: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (filename.includes("/") || filename.includes("..") || ownerId.includes("..") || ownerId.includes("/")) return null

  if (s3) {
    return downloadFileFromS3(`uploads/${ownerId}/${filename}`)
  }

  try {
    const filePath = path.join(LOCAL_UPLOADS_DIR, ownerId, filename)
    const resolved = path.resolve(filePath)
    if (!resolved.startsWith(path.resolve(LOCAL_UPLOADS_DIR) + path.sep)) return null
    const buffer = await fs.readFile(resolved)
    const contentType = CONTENT_TYPE_BY_EXT[path.extname(filename).toLowerCase()] ?? "application/octet-stream"
    return { buffer, contentType }
  } catch {
    return null
  }
}

/** Efface tous les fichiers uploadés par un utilisateur (droit à l'effacement). */
export async function deleteUserUploads(ownerId: string): Promise<void> {
  if (!ownerId || ownerId.includes("/") || ownerId.includes("..")) return
  if (s3) {
    await deletePrefixFromS3(`uploads/${ownerId}/`)
    return
  }
  await fs.rm(path.join(LOCAL_UPLOADS_DIR, ownerId), { recursive: true, force: true })
}
