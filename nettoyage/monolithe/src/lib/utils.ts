import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatGpa(gpa: number): string {
  return gpa.toFixed(2)
}

export function getGpaColor(gpa: number): string {
  if (gpa >= 16) return "text-green-400"
  if (gpa >= 12) return "text-yellow-400"
  if (gpa >= 8) return "text-orange-400"
  return "text-red-400"
}

export function getSeriousnessColor(score: number): string {
  if (score >= 80) return "text-green-400"
  if (score >= 60) return "text-yellow-400"
  if (score >= 40) return "text-orange-400"
  return "text-red-400"
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export function getPlacementLabel(score: number): { label: string; level: string } {
  if (score < 40) return { label: "Non admis", level: "REFUSED" }
  if (score < 60) return { label: "Débutant", level: "BEGINNER" }
  if (score < 80) return { label: "Intermédiaire", level: "INTERMEDIATE" }
  return { label: "Avancé", level: "ADVANCED" }
}
