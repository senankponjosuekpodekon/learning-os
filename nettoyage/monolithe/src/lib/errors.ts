import { Prisma } from "@prisma/client"

export class AppError extends Error {
  public readonly status: number
  public readonly code?: string

  constructor(message: string, status: number = 500, code?: string) {
    super(message)
    this.status = status
    this.code = code
    this.name = "AppError"
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError
}

export function isPrismaError(err: unknown): err is Error {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError ||
    err instanceof Prisma.PrismaClientValidationError ||
    err instanceof Prisma.PrismaClientInitializationError ||
    err instanceof Prisma.PrismaClientRustPanicError
  )
}

export function mapPrismaError(
  error: unknown
): { status: number; message: string; code?: string } | null {
  if (!isPrismaError(error)) {
    return null
  }

  const code = (error as { code?: string }).code

  switch (code) {
    case "P2002":
      return {
        status: 409,
        message: "Conflit de données (valeur déjà existante).",
        code,
      }
    case "P2003":
      return {
        status: 400,
        message: "Référence invalide (clé étrangère).",
        code,
      }
    case "P2014":
      return {
        status: 400,
        message: "Violation de relation.",
        code,
      }
    case "P2025":
      return {
        status: 404,
        message: "Ressource introuvable.",
        code,
      }
    default:
      return {
        status: 500,
        message: "Erreur de base de données.",
        code,
      }
  }
}
