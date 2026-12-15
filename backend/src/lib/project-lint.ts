// Lint éditorial des guided projects — l'éditeur refuse les mauvais labs.
// Règles tirées du modèle IBM Skills Network :
// - pas de projet sans vérification automatique (check) sur au moins une étape
// - pas d'étape sans « pourquoi »
// - pas de projet estimé à plus de 70 minutes (une séance)
// - pas de solution visible par défaut : la solution doit exister mais reste repliée (règle UI)
// - le dernier tiers doit contenir au moins un exercice ouvert (fade anti-copycat)
// - un prochain projet concret est requis pour publier

import { validateMoulinetteCommand } from "./moulinette"

export type LintInput = {
  title: string
  promise: string
  previewDescription?: string | null
  estimatedMinutes: number
  nextProjectId?: string | null
  steps: Array<{
    order: number
    title: string
    why: string
    instructions: string
    expectedResult: string
    solution?: string | null
    checkType?: string | null
    checkCommand?: string | null
    checkConfig?: unknown
    isExercise: boolean
  }>
}

export type LintIssue = {
  code: string
  message: string
  stepOrder?: number
}

export function lintGuidedProject(project: LintInput): LintIssue[] {
  const issues: LintIssue[] = []

  if (!project.promise?.trim()) {
    issues.push({ code: "NO_PROMISE", message: "La promesse du projet (ce que l'apprenant construit) est obligatoire." })
  }
  if (!project.previewDescription?.trim()) {
    issues.push({
      code: "NO_PREVIEW",
      message: "Décrivez l'application finie : elle doit être visible dans les premières pages pour retenir l'apprenant.",
    })
  }
  if (project.estimatedMinutes > 70) {
    issues.push({
      code: "TOO_LONG",
      message: `${project.estimatedMinutes} min estimées : un guided project tient en une séance (max 70 min). Découpez en plusieurs projets.`,
    })
  }
  if (project.estimatedMinutes < 10) {
    issues.push({ code: "TOO_SHORT", message: "Moins de 10 minutes : ce contenu est une étape, pas un projet." })
  }

  const steps = [...project.steps].sort((a, b) => a.order - b.order)
  if (steps.length < 3) {
    issues.push({ code: "TOO_FEW_STEPS", message: "Un guided project a au moins 3 étapes." })
  }

  const stepConfigured = (step: (typeof steps)[number]): boolean => {
    const type = step.checkType ?? "COMMAND"
    if (type === "COMMAND") return !!step.checkCommand?.trim()
    const config = step.checkConfig as { file?: string; rubric?: string } | null | undefined
    if (!config?.file?.trim()) return false
    if (type === "AI_REVIEW") return !!config.rubric?.trim()
    return type === "FILE_ASSERT"
  }

  for (const step of steps) {
    const type = step.checkType ?? "COMMAND"
    if (type === "COMMAND" && step.checkCommand?.trim()) {
      const validation = validateMoulinetteCommand(step.checkCommand)
      if (!validation.ok) {
        issues.push({
          code: "CHECK_UNRUNNABLE",
          message: `Le check de l'étape ${step.order} sera refusé par le sandbox (${validation.reason}) — aucun apprenant ne pourra le passer.`,
          stepOrder: step.order,
        })
      }
    }
    const config = step.checkConfig as { minScore?: number } | null | undefined
    if (type === "AI_REVIEW" && config?.minScore !== undefined && (config.minScore < 0 || config.minScore > 1)) {
      issues.push({
        code: "CHECK_INVALID_CONFIG",
        message: `Étape ${step.order} : le score minimum doit être entre 0 et 1 (reçu ${config.minScore}) — sinon le passage est impossible ou trivial.`,
        stepOrder: step.order,
      })
    }
    if ((type === "FILE_ASSERT" || type === "AI_REVIEW") && !stepConfigured(step)) {
      issues.push({
        code: "CHECK_UNCONFIGURED",
        message: `Étape ${step.order} : le check ${type} est incomplet (fichier cible${type === "AI_REVIEW" ? " et rubric" : ""} requis) — aucun apprenant ne pourra le passer.`,
        stepOrder: step.order,
      })
    }
  }

  const hasCheck = steps.some((s) => stepConfigured(s))
  if (!hasCheck) {
    issues.push({
      code: "NO_CHECK",
      message: "Aucune vérification automatique : un projet sans check ne peut pas être publié (pas de validation sur parole).",
    })
  }

  for (const step of steps) {
    if (!step.why?.trim()) {
      issues.push({
        code: "STEP_NO_WHY",
        stepOrder: step.order,
        message: `Étape ${step.order} « ${step.title} » : le pourquoi est obligatoire. « Exécutez ceci » n'est pas une étape.`,
      })
    }
    if (!step.expectedResult?.trim()) {
      issues.push({
        code: "STEP_NO_EXPECTED",
        stepOrder: step.order,
        message: `Étape ${step.order} « ${step.title} » : le résultat attendu (« vous devriez voir… ») est obligatoire.`,
      })
    }
    if (step.solution?.trim() && !stepConfigured(step) && step.isExercise) {
      issues.push({
        code: "EXERCISE_NO_CHECK",
        stepOrder: step.order,
        message: `Étape ${step.order} : un exercice avec solution mais sans vérification automatique récompense le copier-coller.`,
      })
    }
  }

  if (steps.length >= 3) {
    const lastThirdStart = Math.ceil((steps.length * 2) / 3)
    const lastThird = steps.filter((s) => s.order > lastThirdStart)
    if (!lastThird.some((s) => s.isExercise)) {
      issues.push({
        code: "NO_FADE",
        message: "Le dernier tiers du projet doit contenir au moins un exercice ouvert (isExercise) où le scaffolding disparaît.",
      })
    }
  }

  return issues
}

export function lintBlockingErrors(issues: LintIssue[]): LintIssue[] {
  // Toutes les règles sont bloquantes à la publication ; en brouillon seules les données invalides bloquent.
  return issues
}
