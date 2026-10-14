import type { ReviewRating } from '../../types/database'

export type ReviewState = {
  repetition: number
  easeFactor: number
  intervalDays: number
  dueDate: string
}

export type ReviewResult = ReviewState & {
  rating: ReviewRating
}

const MIN_EASE = 1.3
const MAX_EASE = 3.5
const MAX_INTERVAL = 36500

function addDays(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value))
}

/**
 * Explainable educational scheduler inspired by SM-2.
 * Again resets learning to one day, Hard advances conservatively, Good uses the
 * current ease factor, and Easy adds a 30% ease bonus. Ease is bounded to keep
 * schedules usable; this is not a clinically validated or optimal algorithm.
 */
export function calculateNextReview(
  state: ReviewState,
  rating: ReviewRating,
  reviewDate: string,
): ReviewResult {
  const easeFactor = clamp(state.easeFactor || 2.5, MIN_EASE, MAX_EASE)
  const repetition = Math.max(0, state.repetition || 0)
  const intervalDays = Math.max(0, state.intervalDays || 0)
  let nextEase = easeFactor
  let nextRepetition: number
  let nextInterval: number

  if (rating === 'again') {
    nextRepetition = 0
    nextInterval = 1
    nextEase = easeFactor - 0.2
  } else if (rating === 'hard') {
    nextRepetition = repetition + 1
    nextInterval = repetition === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2))
    nextEase = easeFactor - 0.15
  } else if (rating === 'good') {
    nextRepetition = repetition + 1
    nextInterval =
      repetition === 0
        ? 1
        : repetition === 1
          ? 6
          : Math.round(intervalDays * easeFactor)
  } else {
    nextRepetition = repetition + 1
    nextInterval =
      repetition === 0 ? 4 : Math.round(Math.max(1, intervalDays) * easeFactor * 1.3)
    nextEase = easeFactor + 0.15
  }

  nextInterval = clamp(nextInterval, 1, MAX_INTERVAL)
  nextEase = clamp(nextEase, MIN_EASE, MAX_EASE)
  return {
    rating,
    repetition: nextRepetition,
    easeFactor: Number(nextEase.toFixed(2)),
    intervalDays: nextInterval,
    dueDate: addDays(reviewDate, nextInterval),
  }
}

export function isReviewDue(nextReviewDate: string, today: string) {
  return nextReviewDate <= today
}

export const schedulerBounds = {
  minEase: MIN_EASE,
  maxEase: MAX_EASE,
  maxInterval: MAX_INTERVAL,
}
