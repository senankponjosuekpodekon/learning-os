export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"] as const
export type AdminRole = (typeof ADMIN_ROLES)[number]

export function isAdmin(role: string): boolean {
  return ADMIN_ROLES.includes(role as AdminRole)
}
