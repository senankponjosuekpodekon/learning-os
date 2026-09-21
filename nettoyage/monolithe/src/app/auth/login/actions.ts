"use server"

import { signIn } from "@/lib/auth"
import { logger } from "@/lib/logger"
import { AuthError } from "next-auth"

function getString(value: FormDataEntryValue | null): string | null {
  if (typeof value === "string") return value
  return null
}

export type LoginState = { error?: string } | null

function isRedirectError(err: unknown): boolean {
  if (typeof err === "object" && err !== null) {
    const e = err as { digest?: string; message?: string }
    return (
      (typeof e.digest === "string" && e.digest.startsWith("NEXT_REDIRECT")) ||
      (typeof e.message === "string" && e.message.startsWith("NEXT_REDIRECT"))
    )
  }
  return false
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = getString(formData.get("email"))
  const redirectTo = getString(formData.get("redirectTo"))
  logger.info("[loginAction] invoked", { email, redirectTo })

  try {
    await signIn("credentials", formData)
  } catch (err) {
    if (isRedirectError(err)) {
      throw err
    }

    if (err instanceof AuthError) {
      logger.warn(`[loginAction] credentials sign in failed: ${err.message}`)
      return { error: "Email ou mot de passe incorrect." }
    }

    logger.error(
      "[loginAction] unexpected server error during login",
      err instanceof Error ? { message: err.message, stack: err.stack } : { error: String(err) }
    )
    return { error: "Une erreur serveur est survenue. Réessaie dans un instant." }
  }
  return null
}
