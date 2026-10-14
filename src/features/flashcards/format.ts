import type { Flashcard } from '../../types/database'

export function normalizeTags(value: string) {
  return [
    ...new Set(
      value
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
    ),
  ].slice(0, 30)
}

export function isNewCard(card: Pick<Flashcard, 'repetition' | 'last_reviewed_at'>) {
  return card.repetition === 0 && !card.last_reviewed_at
}

export function cardStatus(
  card: Pick<Flashcard, 'repetition' | 'last_reviewed_at' | 'next_review_date'>,
  today: string,
) {
  if (isNewCard(card)) return 'new' as const
  if (card.next_review_date <= today) return 'due' as const
  return 'reviewed' as const
}
