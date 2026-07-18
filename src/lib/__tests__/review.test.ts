import { describe, it, expect, vi } from "vitest"
import { cleanJson, generateAIReviewQuestions, scoreAIAnswers } from "../review"

describe("cleanJson", () => {
  it("extracts the JSON object from markdown", () => {
    const raw = 'Some text before\n```json\n{"a":1}\n```\nAfter'
    expect(cleanJson(raw)).toBe('{"a":1}')
  })

  it("returns raw string when no JSON object found", () => {
    const raw = "no json here"
    expect(cleanJson(raw)).toBe("no json here")
  })
})

describe("generateAIReviewQuestions", () => {
  it("returns parsed questions from Ollama response", async () => {
    const mockResponse = {
      response: '{"questions":[{"id":"q1","question":"Q1","type":"open","expectedPoints":["p1"]}]}',
    }
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    })

    const result = await generateAIReviewQuestions({
      moduleTitle: "Intro",
      moduleDescription: "Test",
      exercises: [],
      skills: [{ name: "skill" }],
    })

    expect(result.questions).toHaveLength(1)
    expect(result.questions[0].question).toBe("Q1")
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})

describe("scoreAIAnswers", () => {
  it("returns parsed score and feedback", async () => {
    const mockResponse = {
      response: '{"score":15,"notes":"Good","feedback":"Practice more"}',
    }
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockResponse),
    })

    const result = await scoreAIAnswers({
      moduleTitle: "Intro",
      moduleDescription: "Test",
      questions: [{ id: "q1", question: "Q1", type: "open", expectedPoints: ["p1"] }],
      answers: [{ questionId: "q1", answer: "A1" }],
    })

    expect(result.score).toBe(15)
    expect(result.notes).toBe("Good")
    expect(result.feedback).toBe("Practice more")
  })
})
