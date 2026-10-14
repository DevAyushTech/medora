import { useEffect, useState } from 'react'
import { loadRevisionInsights } from '../lib/data/revision'
import { studyErrorMessage } from '../lib/errors'

export function useRevisionInsights(today: string) {
  const [data, setData] = useState<{
    due: number
    fresh: number
    reviewsToday: number
    quizAttempts: number
  } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      void loadRevisionInsights(today)
        .then((result) => {
          if (active) setData(result)
        })
        .catch((cause) => {
          if (active)
            setError(
              studyErrorMessage(
                cause,
                'Revision insights are temporarily unavailable.',
              ),
            )
        })
    })
    return () => {
      active = false
    }
  }, [today])
  return { data, error }
}
