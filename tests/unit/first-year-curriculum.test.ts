import { describe, expect, it } from 'vitest'

import {
  firstYearCurriculum,
  curriculumSeedSummary,
} from '../../src/lib/data/firstYearCurriculum'
import {
  firstYearFlashcards,
  firstYearQuizBank,
} from '../../src/lib/data/firstYearRevisionBank'
import {
  canonicalChuvsuSubjectName,
  chuvsu2025PlanSource,
  chuvsu2025Subjects,
  chuvsuRpdUrl,
  getProgrammeNoteSubjectNames,
} from '../../src/lib/data/chuvsuOfficialPlan2025'

const containsCyrillic = (value: string) =>
  Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0
    return codePoint >= 0x0400 && codePoint <= 0x04ff
  })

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

  it('includes the complete public 2025 ChuvSU General Medicine subject inventory', () => {
    expect(chuvsu2025PlanSource.url).toBe(
      'https://up.chuvsu.ru/Plans/Plan.aspx?id=2615',
    )
    expect(chuvsu2025Subjects).toHaveLength(90)
    expect(new Set(chuvsu2025Subjects.map((subject) => subject.name)).size).toBe(
      chuvsu2025Subjects.length,
    )
    expect(
      chuvsu2025Subjects.some((subject) => subject.group === 'clinical_medicine'),
    ).toBe(true)
    expect(
      chuvsu2025Subjects.some((subject) => subject.group === 'clinical_practice'),
    ).toBe(true)
    expect(
      chuvsu2025Subjects.some((subject) => subject.group === 'university_core'),
    ).toBe(true)
    expect(
      chuvsu2025Subjects.every((subject) => containsCyrillic(subject.officialName)),
    ).toBe(true)
    expect(chuvsu2025Subjects.every((subject) => containsCyrillic(subject.block))).toBe(
      true,
    )
    const rpdIds = chuvsu2025Subjects.flatMap((subject) =>
      subject.rpdId ? [subject.rpdId] : [],
    )
    expect(rpdIds).toHaveLength(79)
    expect(new Set(rpdIds).size).toBe(rpdIds.length)
    expect(chuvsuRpdUrl({ rpdId: 205837 })).toBe(
      'https://up.chuvsu.ru/RPD/RPDPrinter.aspx?id=205837',
    )
    const rpdIdFor = (name: string) =>
      chuvsu2025Subjects.find((subject) => subject.name === name)?.rpdId
    expect(rpdIdFor('Latin Language')).toBe(205827)
    expect(rpdIdFor('Normal Physiology')).toBe(239732)
    expect(rpdIdFor('Phthisiology (Tuberculosis Medicine)')).toBe(205862)
    expect(rpdIdFor('Clinical Practice: Outpatient Physician Assistant')).toBe(205880)
    expect(rpdIdFor('Sports Tourism')).toBe(205897)
    expect(rpdIdFor('Epidemiology')).toBeUndefined()
  })

  it('maps legacy subject names to the official subject path without creating duplicates', () => {
    expect(canonicalChuvsuSubjectName('Medical Biophysics')).toBe('Medical Physics')
    expect(canonicalChuvsuSubjectName('Human Physiology')).toBe('Normal Physiology')
    expect(canonicalChuvsuSubjectName('Histology and Embryology')).toBe(
      'Histology, Embryology and Cytology',
    )
  })

  it('prepares private note paths for every official subject and custom first-year subject', () => {
    const names = getProgrammeNoteSubjectNames([
      'Medical Biophysics',
      'Physiology',
      'Medical Russian and Patient Communication',
      'An extra elective',
    ])
    expect(names).toContain('Medical Physics')
    expect(names).toContain('Normal Physiology')
    expect(names).toContain('Medical Russian and Patient Communication')
    expect(names).toContain('An extra elective')
    expect(chuvsu2025Subjects.every((subject) => names.includes(subject.name))).toBe(
      true,
    )
    expect(new Set(names).size).toBe(names.length)
  })
})
