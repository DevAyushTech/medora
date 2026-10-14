import { ArrowLeft, Construction } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Card, CardContent } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeading } from '../../components/ui/PageHeading'
import { buttonClassName } from '../../components/ui/buttonStyles'

interface FeaturePlaceholderPageProps {
  description: string
  title: string
}

export function FeaturePlaceholderPage({
  description,
  title,
}: FeaturePlaceholderPageProps) {
  return (
    <>
      <PageHeading
        description={description}
        eyebrow="Not included in this release"
        title={title}
      />
      <Card>
        <CardContent>
          <EmptyState
            description="This feature is intentionally not part of the current release. No private content is loaded here."
            icon={Construction}
            title="Feature not available"
          />
          <Link className={buttonClassName('ghost', 'mt-4')} to="/app">
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to Medical HQ
          </Link>
        </CardContent>
      </Card>
    </>
  )
}
