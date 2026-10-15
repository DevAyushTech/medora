import { ArrowDown, ArrowUp, Copy, Edit3, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader } from '../../components/ui/Card'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { DataState } from '../../components/ui/DataState'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { Input } from '../../components/ui/Input'
import { PageHeading } from '../../components/ui/PageHeading'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useStudyWorkspace } from '../../hooks/useStudyWorkspace'
import {
  createQuestion,
  createQuiz,
  deleteQuestion,
  loadQuizForEdit,
  safeRevisionError,
  updateQuestion,
  updateQuestionPosition,
  updateQuiz,
} from '../../lib/data/revision'
import type { Quiz, QuizQuestion, QuizQuestionType } from '../../types/database'

type QuestionForm = {
  type: QuizQuestionType
  prompt: string
  options: string
  correct: string
  explanation: string
  marks: string
  topicId: string
}
const blankQuestion: QuestionForm = {
  type: 'single_choice',
  prompt: '',
  options: '',
  correct: '1',
  explanation: '',
  marks: '1',
  topicId: '',
}

export function QuizBuilderPage() {
  const { quizId } = useParams()
  const navigate = useNavigate()
  const workspace = useStudyWorkspace()
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [threshold, setThreshold] = useState('60')
  const [question, setQuestion] = useState<QuestionForm>(blankQuestion)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    quizId ? 'loading' : 'ready',
  )
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [pending, setPending] = useState(false)
  const [deleteQuestionId, setDeleteQuestionId] = useState<string | null>(null)
  const manualQuizId = useRef<string | null>(null)
  const manualQuestionId = useRef<string | null>(null)

  useEffect(() => {
    if (!quizId) return
    let active = true
    queueMicrotask(() => {
      void loadQuizForEdit(quizId)
        .then((result) => {
          if (!active) return
          setQuiz(result.quiz)
          setQuestions(result.questions)
          setTitle(result.quiz.title)
          setDescription(result.quiz.description)
          setSubjectId(result.quiz.subject_id ?? '')
          setThreshold(String(Math.round(result.quiz.pass_threshold * 100)))
          setStatus('ready')
        })
        .catch((cause) => {
          if (!active) return
          setError(safeRevisionError(cause, 'Quiz could not be loaded.'))
          setStatus('error')
        })
    })
    return () => {
      active = false
    }
  }, [quizId])

  async function saveQuizDetails(event?: FormEvent) {
    event?.preventDefault()
    setPending(true)
    setFormError('')
    try {
      const input = {
        title,
        description,
        subjectId: subjectId || null,
        passThreshold: Number(threshold) / 100,
      }
      if (quizId) {
        const result = await updateQuiz(quizId, input)
        setQuiz(result)
      } else {
        const result = await createQuiz({
          ...input,
          id: (manualQuizId.current ??= crypto.randomUUID()),
        })
        manualQuizId.current = null
        navigate(`/app/quizzes/${result.id}/edit`, { replace: true })
        setQuiz(result)
      }
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Quiz details could not be saved.'))
    } finally {
      setPending(false)
    }
  }
  function parseQuestion() {
    const options =
      question.type === 'true_false'
        ? ['True', 'False']
        : question.options
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean)
    const correctIndices = question.correct
      .split(',')
      .map((item) => Number(item.trim()) - 1)
      .filter((item) => Number.isInteger(item) && item >= 0)
    return {
      questionType: question.type,
      prompt: question.prompt,
      options,
      correctIndices,
      explanation: question.explanation,
      marks: Number(question.marks),
      topicId: question.topicId || null,
      position: editingQuestionId
        ? (questions.find((item) => item.id === editingQuestionId)?.position ?? 0)
        : questions.length,
    }
  }
  async function saveQuestion(event: FormEvent) {
    event.preventDefault()
    if (!quizId) {
      setFormError('Save the quiz details before adding questions.')
      return
    }
    setPending(true)
    setFormError('')
    try {
      if (!editingQuestionId && questions.length >= 200) {
        throw new Error('A quiz cannot contain more than 200 questions.')
      }
      const input = parseQuestion()
      if (editingQuestionId) await updateQuestion(editingQuestionId, input)
      else {
        await createQuestion(quizId, {
          ...input,
          id: (manualQuestionId.current ??= crypto.randomUUID()),
        })
        manualQuestionId.current = null
      }
      const result = await loadQuizForEdit(quizId)
      setQuestions(result.questions)
      setQuestion(blankQuestion)
      setEditingQuestionId(null)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Question could not be saved.'))
    } finally {
      setPending(false)
    }
  }
  function editQuestion(item: QuizQuestion) {
    setEditingQuestionId(item.id)
    setQuestion({
      type: item.question_type,
      prompt: item.prompt,
      options: item.question_type === 'true_false' ? '' : item.options.join('\n'),
      correct: item.correct_indices.map((index) => index + 1).join(','),
      explanation: item.explanation,
      marks: String(item.marks),
      topicId: item.topic_id ?? '',
    })
  }
  async function removeQuestion() {
    if (!deleteQuestionId || !quizId) return
    setPending(true)
    try {
      await deleteQuestion(deleteQuestionId)
      setDeleteQuestionId(null)
      const result = await loadQuizForEdit(quizId)
      setQuestions(result.questions)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Question could not be deleted.'))
    } finally {
      setPending(false)
    }
  }
  async function moveQuestion(id: string, direction: -1 | 1) {
    if (!quizId) return
    const index = questions.findIndex((item) => item.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= questions.length) return
    setPending(true)
    try {
      const reordered = [...questions]
      const [moved] = reordered.splice(index, 1)
      reordered.splice(target, 0, moved)
      for (const [position, item] of reordered.entries())
        await updateQuestionPosition(item.id, position)
      setQuestions((await loadQuizForEdit(quizId)).questions)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Question order could not be saved.'))
    } finally {
      setPending(false)
    }
  }
  async function duplicateQuestion(item: QuizQuestion) {
    if (!quizId) return
    setPending(true)
    try {
      await createQuestion(quizId, {
        questionType: item.question_type,
        prompt: item.prompt,
        options: item.options,
        correctIndices: item.correct_indices,
        explanation: item.explanation,
        marks: item.marks,
        topicId: item.topic_id,
        position: questions.length,
      })
      setQuestions((await loadQuizForEdit(quizId)).questions)
    } catch (cause) {
      setFormError(safeRevisionError(cause, 'Question could not be duplicated.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <DataState
      error={error || workspace.error}
      loading={status === 'loading' || workspace.status === 'loading'}
      onRetry={() => window.location.reload()}
    >
      {status === 'ready' && workspace.data ? (
        <>
          <PageHeading
            compact
            description="Author your own question sets. MEDORA stores answer snapshots for historical attempt integrity."
            eyebrow="Quiz builder"
            title={quiz ? 'Refine your practice set.' : 'Create a practice set.'}
          />
          <Card className="mb-6">
            <CardHeader>
              <h2 className="text-lg font-semibold text-clinical-navy">Quiz details</h2>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-4 md:grid-cols-2"
                onSubmit={(event) => void saveQuizDetails(event)}
              >
                <Input
                  className="md:col-span-2"
                  label="Title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                />
                <Textarea
                  className="md:col-span-2"
                  label="Description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                />
                <Select
                  label="Subject"
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                >
                  <option value="">No subject</option>
                  {workspace.data.subjects
                    .filter((subject) => !subject.archived)
                    .map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                </Select>
                <Input
                  label="Pass threshold (%)"
                  type="number"
                  min={0}
                  max={100}
                  value={threshold}
                  onChange={(event) => setThreshold(event.target.value)}
                />
                <Button className="md:col-span-2" disabled={pending} type="submit">
                  <Save className="size-4" />
                  {pending ? 'Saving…' : 'Save quiz details'}
                </Button>
              </form>
              {formError && !quizId && (
                <div className="mt-4">
                  <ErrorMessage>{formError}</ErrorMessage>
                </div>
              )}
            </CardContent>
          </Card>
          {quizId && (
            <>
              <Card className="mb-6">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-clinical-navy">
                        {editingQuestionId ? 'Edit question' : 'Add a question'}
                      </h2>
                      <p className="mt-1 text-sm text-ink/60">
                        Use 1-based option numbers in the correct-answer field: `1` or
                        `1,3`.
                      </p>
                    </div>
                    <Plus className="size-5 text-muted-teal" />
                  </div>
                </CardHeader>
                <CardContent>
                  <form className="grid gap-4" onSubmit={saveQuestion}>
                    <Select
                      label="Question type"
                      value={question.type}
                      onChange={(event) =>
                        setQuestion({
                          ...question,
                          type: event.target.value as QuizQuestionType,
                          options:
                            event.target.value === 'true_false' ? '' : question.options,
                          correct: '1',
                        })
                      }
                    >
                      <option value="single_choice">Single answer</option>
                      <option value="multiple_select">Multiple select</option>
                      <option value="true_false">True / false</option>
                    </Select>
                    <Textarea
                      label="Question prompt"
                      value={question.prompt}
                      onChange={(event) =>
                        setQuestion({ ...question, prompt: event.target.value })
                      }
                      rows={3}
                      required
                    />
                    {question.type !== 'true_false' && (
                      <Textarea
                        label="Answer options · one per line"
                        value={question.options}
                        onChange={(event) =>
                          setQuestion({ ...question, options: event.target.value })
                        }
                        rows={5}
                        required
                      />
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Correct option number(s)"
                        value={question.correct}
                        onChange={(event) =>
                          setQuestion({ ...question, correct: event.target.value })
                        }
                      />
                      <Input
                        label="Marks"
                        type="number"
                        min={0.1}
                        step={0.1}
                        value={question.marks}
                        onChange={(event) =>
                          setQuestion({ ...question, marks: event.target.value })
                        }
                      />
                    </div>
                    <Select
                      label="Topic (optional)"
                      value={question.topicId}
                      onChange={(event) =>
                        setQuestion({ ...question, topicId: event.target.value })
                      }
                    >
                      <option value="">No topic</option>
                      {workspace.data.topics
                        .filter(
                          (topic) =>
                            !topic.archived &&
                            (workspace.data?.subjects.some(
                              (subject) =>
                                subject.id === topic.subject_id && !subject.archived,
                            ) ??
                              false) &&
                            (!subjectId || topic.subject_id === subjectId),
                        )
                        .map((topic) => (
                          <option key={topic.id} value={topic.id}>
                            {topic.title}
                          </option>
                        ))}
                    </Select>
                    <Textarea
                      label="Explanation (optional)"
                      value={question.explanation}
                      onChange={(event) =>
                        setQuestion({ ...question, explanation: event.target.value })
                      }
                      rows={3}
                    />
                    <div className="flex gap-2">
                      <Button disabled={pending} type="submit">
                        {pending
                          ? 'Saving…'
                          : editingQuestionId
                            ? 'Save question'
                            : 'Add question'}
                      </Button>
                      {editingQuestionId && (
                        <Button
                          disabled={pending}
                          onClick={() => {
                            setEditingQuestionId(null)
                            setQuestion(blankQuestion)
                          }}
                          type="button"
                          variant="ghost"
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                  {formError && (
                    <div className="mt-4">
                      <ErrorMessage>{formError}</ErrorMessage>
                    </div>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <h2 className="text-lg font-semibold text-clinical-navy">
                    Questions ({questions.length})
                  </h2>
                </CardHeader>
                <CardContent>
                  {questions.length ? (
                    <div className="space-y-3">
                      {questions.map((item, index) => (
                        <div
                          className="flex items-start gap-3 rounded-xl border border-ink/10 p-4"
                          key={item.id}
                        >
                          <div className="flex flex-col">
                            <Button
                              aria-label={`Move question ${index + 1} up`}
                              disabled={index === 0 || pending}
                              onClick={() => void moveQuestion(item.id, -1)}
                              variant="ghost"
                            >
                              <ArrowUp className="size-3.5" />
                            </Button>
                            <Button
                              aria-label={`Move question ${index + 1} down`}
                              disabled={index === questions.length - 1 || pending}
                              onClick={() => void moveQuestion(item.id, 1)}
                              variant="ghost"
                            >
                              <ArrowDown className="size-3.5" />
                            </Button>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-clinical-navy">
                              {index + 1}. {item.prompt}
                            </p>
                            <p className="mt-1 text-xs text-ink/55">
                              {item.question_type.replace('_', ' ')} · {item.marks} mark
                              {item.marks === 1 ? '' : 's'}
                            </p>
                          </div>
                          <Button
                            aria-label={`Duplicate question ${index + 1}`}
                            disabled={pending}
                            onClick={() => void duplicateQuestion(item)}
                            variant="ghost"
                          >
                            <Copy className="size-4" />
                          </Button>
                          <Button
                            aria-label={`Edit question ${index + 1}`}
                            onClick={() => editQuestion(item)}
                            variant="ghost"
                          >
                            <Edit3 className="size-4" />
                          </Button>
                          <Button
                            aria-label={`Delete question ${index + 1}`}
                            onClick={() => setDeleteQuestionId(item.id)}
                            variant="ghost"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-warm-ivory px-4 py-5 text-sm text-ink/60">
                      Add at least one question before taking this quiz.
                    </p>
                  )}
                </CardContent>
              </Card>
              <div className="mt-6 flex gap-3">
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl bg-medical-sage px-4 py-2.5 text-sm font-semibold text-clinical-navy"
                  to={`/app/quizzes/${quizId}/take`}
                >
                  Preview / take quiz
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-semibold text-clinical-navy hover:bg-medical-sage"
                  to="/app/quizzes"
                >
                  Back to quizzes
                </Link>
              </div>
              <ConfirmDialog
                confirmLabel="Delete question"
                description="Completed attempts keep their own question snapshots. Deleting this authored question affects future attempts only."
                onCancel={() => setDeleteQuestionId(null)}
                onConfirm={() => void removeQuestion()}
                open={Boolean(deleteQuestionId)}
                pending={pending}
                title="Delete this question?"
              />
            </>
          )}
        </>
      ) : null}
    </DataState>
  )
}
