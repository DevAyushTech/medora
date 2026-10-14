import { Link } from 'react-router-dom'

import { buttonClassName } from '../components/ui/buttonStyles'
import { PageHeading } from '../components/ui/PageHeading'

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-warm-ivory px-6 py-12">
      <div className="w-full max-w-xl rounded-3xl border border-ink/10 bg-white p-8 shadow-sm sm:p-12">
        <PageHeading
          eyebrow="MEDORA"
          title="That page is not here."
          description="The foundation is still taking shape. Return to the private entry point to continue."
        />
        <Link className={buttonClassName('primary')} to="/login">
          Return to login
        </Link>
      </div>
    </main>
  )
}
