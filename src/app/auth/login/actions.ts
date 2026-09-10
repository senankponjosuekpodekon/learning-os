"use server"

import { signIn } from "@/lib/auth"
import { AuthError } from "next-auth"

export type LoginState = { error?: string } | null

export async function loginAction(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  try {
    await signIn("credentials", formData)
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Email ou mot de passe incorrect." }
    }
    throw err
  }
  return null
}
