import { createUploadthing, type FileRouter } from "uploadthing/next"
import { safeAuth } from "@/lib/auth"

const f = createUploadthing()

export const ourFileRouter = {
  // Upload PDF pour les briefs de modules (admin seulement)
  modulePdf: f({ pdf: { maxFileSize: "16MB", maxFileCount: 1 } })
    .middleware(async () => {
      const session = await safeAuth()
      if (!session) throw new Error("Non authentifié")
      if (!["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
        throw new Error("Non autorisé")
      }
      return { userId: session.user.id }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return { uploadedBy: metadata.userId, url: file.ufsUrl }
    }),

  // Upload fichier de soumission (apprenants)
  submissionFile: f({
    pdf: { maxFileSize: "32MB" },
    "application/zip": { maxFileSize: "32MB" },
  })
    .middleware(async () => {
      const session = await safeAuth()
      if (!session) throw new Error("Non authentifié")
      return { userId: session.user.id }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return { uploadedBy: metadata.userId, url: file.ufsUrl }
    }),
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter
