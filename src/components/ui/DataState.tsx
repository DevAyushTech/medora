import { RefreshCcw } from 'lucide-react'
import { Children } from 'react'

import { Button } from './Button'
import { Card, CardContent } from './Card'
import { EmptyState } from './EmptyState'
import { ErrorMessage } from './ErrorMessage'
import { LoadingState } from './LoadingState'

interface DataStateProps {
  children: React.ReactNode
  error: string
  loading: boolean
  onRetry: () => void
  loaded?: boolean
}

export function DataState({
  children,
  error,
  loading,
  onRetry,
  loaded,
}: DataStateProps) {
  const hasContent = loaded ?? Children.toArray(children).length > 0
  if (loading && !hasContent) {
    return (
      <Card>
        <CardContent>
          <LoadingState label="Loading your study workspace…" />
        </CardContent>
      </Card>
    )
  }
  if (error && !hasContent) {
    return (
      <Card>
        <CardContent className="space-y-4">
          <ErrorMessage>{error}</ErrorMessage>
          <Button variant="secondary" onClick={onRetry}>
            <RefreshCcw className="size-4" /> Try again
          </Button>
        </CardContent>
      </Card>
    )
  }
  if (loading || error) {
    return (
      <div aria-busy={loading} className="space-y-4">
        {loading ? <LoadingState label="Updating your study workspace…" /> : null}
        {error ? (
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <ErrorMessage>{error}</ErrorMessage>
            </div>
            <Button
              aria-label="Retry loading study data"
              onClick={onRetry}
              variant="secondary"
            >
              <RefreshCcw className="size-4" /> Retry
            </Button>
          </div>
        ) : null}
        {children}
      </div>
    )
  }
  return <>{children}</>
}

export function NoRecords({
  action,
  description,
  title,
}: {
  action?: React.ReactNode
  description: string
  title: string
}) {
  return (
    <Card>
      <CardContent>
        <EmptyState action={action} description={description} title={title} />
      </CardContent>
    </Card>
  )
}
