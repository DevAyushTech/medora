import { useCallback, useEffect, useRef, useState } from 'react'
import { loadWorkspace, type WorkspaceData } from '../lib/data/study'
import { studyErrorMessage } from '../lib/errors'

export function useStudyWorkspace() {
  const [data, setData] = useState<WorkspaceData | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const activeRequest = useRef<AbortController | null>(null)

  const load = useCallback(async () => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const result = await Promise.race([
        loadWorkspace(controller.signal),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), 30000)
        }),
      ])
      if (controller.signal.aborted) return
      setData(result)
      setStatus('ready')
      setError('')
    } catch (cause) {
      if (controller.signal.aborted) return
      setStatus('error')
      setError(
        studyErrorMessage(
          cause,
          'Study data could not be loaded. Check your connection or sign in again, then retry.',
        ),
      )
    } finally {
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  const reload = useCallback(async () => {
    setStatus('loading')
    setError('')
    await load()
  }, [load])

  useEffect(() => {
    let mounted = true
    queueMicrotask(() => {
      if (mounted) void load()
    })
    return () => {
      mounted = false
      activeRequest.current?.abort()
    }
  }, [load])

  return { data, error, reload, status }
}
