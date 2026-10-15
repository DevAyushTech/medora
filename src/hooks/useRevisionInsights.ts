import { useEffect, useState } from 'react'
import { loadRevisionInsights } from '../lib/data/revision'
import { studyErrorMessage } from '../lib/errors'

export function useRevisionInsights(today: string | null) {
  const [data, setData] = useState<{
    due: number
    fresh: number
    reviewsToday: number
    quizAttempts: number
  } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    let active = true
    if (!today) {
      return () => {
        active = false
      }
    }
    queueMicrotask(() => {
      if (!active) return
      setLoading(true)
      setError('')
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
        .finally(() => {
          if (active) setLoading(false)
        })
    })
    return () => {
      active = false
    }
  }, [today])
  return { data, error, loading }
}
