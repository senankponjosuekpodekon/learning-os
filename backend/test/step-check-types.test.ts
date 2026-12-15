import { describe, expect, it } from "vitest"
import { runFileAssert, stepHasCheck } from "../src/lib/step-check"
import { lintGuidedProject } from "../src/lib/project-lint"

describe("runFileAssert", () => {
  const files = [
    { path: "workflow.json", content: JSON.stringify({ nodes: [{ type: "n8n-nodes-base.if" }], connections: {} }) },
    { path: "notes.md", content: "# Analyse\n\nLes capteurs montrent une dérive." },
  ]

  it("passe quand toutes les assertions sont satisfaites", () => {
    const result = runFileAssert(files, {
      file: "workflow.json",
      mustBeJson: true,
      jsonKeys: ["nodes.0.type", "connections"],
      mustContain: ["n8n-nodes-base.if"],
    })
    expect(result.passed).toBe(true)
  })

  it("échoue si le fichier est absent", () => {
    expect(runFileAssert(files, { file: "absent.json" }).passed).toBe(false)
  })

  it("échoue si une sous-chaîne manque", () => {
    const result = runFileAssert(files, { file: "notes.md", mustContain: ["dérive", "conclusion"] })
    expect(result.passed).toBe(false)
    expect(result.output).toContain("exigence 2/2")
  })

  it("échoue si le JSON est invalide", () => {
    const result = runFileAssert([{ path: "bad.json", content: "{oops" }], { file: "bad.json", mustBeJson: true })
    expect(result.passed).toBe(false)
    expect(result.output).toContain("JSON valide")
  })

  it("échoue si une clé JSON manque", () => {
    const result = runFileAssert(files, { file: "workflow.json", mustBeJson: true, jsonKeys: ["nodes.0.missing"] })
    expect(result.passed).toBe(false)
  })
})

describe("stepHasCheck", () => {
  it("COMMAND exige checkCommand", () => {
    expect(stepHasCheck({ checkType: "COMMAND", checkCommand: "node v.js" })).toBe(true)
    expect(stepHasCheck({ checkType: "COMMAND", checkCommand: " " })).toBe(false)
  })
  it("FILE_ASSERT exige un fichier cible", () => {
    expect(stepHasCheck({ checkType: "FILE_ASSERT", checkConfig: { file: "a.json" } })).toBe(true)
    expect(stepHasCheck({ checkType: "FILE_ASSERT", checkConfig: {} })).toBe(false)
  })
  it("AI_REVIEW exige fichier + rubric", () => {
    expect(stepHasCheck({ checkType: "AI_REVIEW", checkConfig: { file: "cv.md", rubric: "critères" } })).toBe(true)
    expect(stepHasCheck({ checkType: "AI_REVIEW", checkConfig: { file: "cv.md" } })).toBe(false)
  })
})

describe("lintGuidedProject — types de checks", () => {
  const base = {
    title: "P", promise: "construire X", previewDescription: "apercu", estimatedMinutes: 45,
    steps: [
      { order: 1, title: "a", why: "w", instructions: "i", expectedResult: "e", isExercise: false },
      { order: 2, title: "b", why: "w", instructions: "i", expectedResult: "e", isExercise: false },
      { order: 3, title: "c", why: "w", instructions: "i", expectedResult: "e", isExercise: true },
    ],
  }
  it("NO_CHECK si aucun type configuré", () => {
    const issues = lintGuidedProject(base)
    expect(issues.some((i) => i.code === "NO_CHECK")).toBe(true)
  })
  it("pas de NO_CHECK avec un FILE_ASSERT configuré", () => {
    const issues = lintGuidedProject({
      ...base,
      steps: base.steps.map((s, i) =>
        i === 2 ? { ...s, checkType: "FILE_ASSERT", checkConfig: { file: "out.json" } } : s
      ),
    })
    expect(issues.some((i) => i.code === "NO_CHECK")).toBe(false)
  })
  it("CHECK_UNCONFIGURED si AI_REVIEW sans rubric", () => {
    const issues = lintGuidedProject({
      ...base,
      steps: base.steps.map((s, i) =>
        i === 2 ? { ...s, checkType: "AI_REVIEW", checkConfig: { file: "cv.md" } } : s
      ),
    })
    expect(issues.some((i) => i.code === "CHECK_UNCONFIGURED")).toBe(true)
  })
})
