import { z } from "zod"

export const domainSectorSchema = z.enum([
  "DIGITAL",
  "INDUSTRY",
  "AERONAUTICS",
  "ENERGY",
  "HEALTH",
  "CONSTRUCTION",
  "LOGISTICS",
  "FINANCE",
  "OTHER",
])

export const domainTrendSchema = z.enum(["GROWING", "STABLE", "DECLINING"])

export const createDomainSchema = z.object({
  name: z.string().min(1).trim(),
  slug: z.string().min(1).trim().toLowerCase(),
  description: z.string().min(1).trim(),
  sector: domainSectorSchema.optional(),
  trend: domainTrendSchema.optional(),
  iconUrl: z.string().trim().optional().nullable(),
})

export const updateDomainSchema = z.object({
  name: z.string().min(1).trim().optional(),
  slug: z.string().min(1).trim().toLowerCase().optional(),
  description: z.string().min(1).trim().optional(),
  sector: domainSectorSchema.optional(),
  trend: domainTrendSchema.optional(),
  iconUrl: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
})

export const createTrackSchema = z.object({
  domainId: z.string().min(1),
  name: z.string().min(1).trim(),
  slug: z.string().min(1).trim().toLowerCase(),
  description: z.string().min(1).trim(),
  targetJob: z.string().min(1).trim(),
  estimatedMonths: z.coerce.number().int().min(1).default(3),
  averageSalary: z.string().trim().optional().nullable(),
  language: z.enum(["FR", "EN"]).default("FR"),
  mode: z.enum(["CLASSIC", "AI_GENERATED"]).default("CLASSIC"),
  trackType: z.enum(["FULL_RECONVERSION", "SPECIALIZATION", "UPSKILLING"]).default("FULL_RECONVERSION"),
  minGpaForStage: z.coerce.number().min(0).max(20).default(12),
  minGpaForCert: z.coerce.number().min(0).max(20).default(14),
  isPublished: z.boolean().default(false),
})

export const updateTrackSchema = z.object({
  domainId: z.string().min(1).optional(),
  name: z.string().min(1).trim().optional(),
  slug: z.string().min(1).trim().toLowerCase().optional(),
  description: z.string().min(1).trim().optional(),
  targetJob: z.string().min(1).trim().optional(),
  estimatedMonths: z.coerce.number().int().min(1).optional(),
  averageSalary: z.string().trim().optional().nullable(),
  language: z.enum(["FR", "EN"]).optional(),
  mode: z.enum(["CLASSIC", "AI_GENERATED"]).optional(),
  trackType: z.enum(["FULL_RECONVERSION", "SPECIALIZATION", "UPSKILLING"]).optional(),
  minGpaForStage: z.coerce.number().min(0).max(20).optional(),
  minGpaForCert: z.coerce.number().min(0).max(20).optional(),
  isPublished: z.boolean().optional(),
})

const marketSkillHorizonSchema = z.enum(["NOW", "MONTHS_3_6", "YEARS_1_2", "DECLINING"])

export const createMarketSkillSchema = z.object({
  domainId: z.string().min(1),
  name: z.string().min(1).trim(),
  horizon: marketSkillHorizonSchema.optional(),
  demandScore: z.coerce.number().int().min(0).max(100).optional(),
  avgSalary: z.string().trim().optional().nullable(),
  sources: z.record(z.string(), z.any()).optional(),
})

export const updateMarketSkillSchema = createMarketSkillSchema.partial().extend({
  isActive: z.boolean().optional(),
})

export type CreateDomainInput = z.infer<typeof createDomainSchema>
export type UpdateDomainInput = z.infer<typeof updateDomainSchema>
export type CreateTrackInput = z.infer<typeof createTrackSchema>
export type UpdateTrackInput = z.infer<typeof updateTrackSchema>
export type CreateMarketSkillInput = z.infer<typeof createMarketSkillSchema>
export type UpdateMarketSkillInput = z.infer<typeof updateMarketSkillSchema>
