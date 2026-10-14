import { RefreshCcw } from 'lucide-react'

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
}

export function DataState({ children, error, loading, onRetry }: DataStateProps) {
  if (loading) {
    return (
      <Card>
        <CardContent>
          <LoadingState label="Loading your study workspace…" />
        </CardContent>
      </Card>
    )
  }
  if (error) {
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
