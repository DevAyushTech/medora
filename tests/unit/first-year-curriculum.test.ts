import { describe, expect, it } from 'vitest'

import {
  firstYearCurriculum,
  curriculumSeedSummary,
} from '../../src/lib/data/firstYearCurriculum'
import {
  firstYearFlashcards,
  firstYearQuizBank,
} from '../../src/lib/data/firstYearRevisionBank'

describe('MEDORA preloaded first-year curriculum', () => {
  it('targets the correct university and General Medicine programme', () => {
    expect(curriculumSeedSummary).toMatchObject({
      university: 'Chuvash State University named after I.N. Ulyanov',
      institute: 'Medical Institute',
      programme: 'General Medicine (31.05.01)',
      academicYear: 1,
      teachingLanguage: 'English',
      timezone: 'Europe/Moscow',
    })
  })

  it('ships a complete first-year foundation map with no empty subjects', () => {
    expect(firstYearCurriculum).toHaveLength(10)
    expect(new Set(firstYearCurriculum.map((subject) => subject.name)).size).toBe(10)
    expect(firstYearCurriculum.every((subject) => subject.topics.length >= 10)).toBe(
      true,
    )
    expect(
      firstYearCurriculum.every((subject) => subject.description.length > 20),
    ).toBe(true)
    expect(firstYearCurriculum.flatMap((subject) => subject.topics)).toHaveLength(131)
  })

  it('does not duplicate topic names inside a subject', () => {
    for (const subject of firstYearCurriculum) {
      const normalized = subject.topics.map((topic) => topic.trim().toLowerCase())
      expect(new Set(normalized).size).toBe(normalized.length)
    }
  })

  it('preloads usable flashcards and subject-specific MCQ quizzes', () => {
    expect(firstYearFlashcards).toHaveLength(20)
    expect(firstYearQuizBank).toHaveLength(10)
    expect(
      firstYearQuizBank.reduce((count, quiz) => count + quiz.questions.length, 0),
    ).toBe(30)
    expect(firstYearQuizBank.every((quiz) => quiz.questions.length >= 3)).toBe(true)
  })

  it('links every starter card and quiz question to an existing subject topic', () => {
    const topicsBySubject = new Map(
      firstYearCurriculum.map((subject) => [subject.name, new Set(subject.topics)]),
    )
    for (const card of firstYearFlashcards) {
      expect(topicsBySubject.get(card.subject)?.has(card.topic)).toBe(true)
    }
    for (const quiz of firstYearQuizBank) {
      const topics = topicsBySubject.get(quiz.subject)
      expect(topics).toBeDefined()
      for (const question of quiz.questions) {
        expect(topics?.has(question.topic)).toBe(true)
      }
    }
  })
})
