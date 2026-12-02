import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RouterProvider } from 'react-router-dom'

import { router } from './router'

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MEDORA route failed to render', error, info.componentStack)
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12">
          <h1 className="font-serif text-3xl text-clinical-navy">
            This page could not load.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted">
            The app may have updated while this tab was open. Refresh to load the latest
            version. Your saved study data is not changed by this error.
          </p>
          <button
            className="mt-6 min-h-11 self-start rounded-xl bg-clinical-navy px-5 py-3 text-sm font-semibold text-white"
            onClick={() => window.location.reload()}
            type="button"
          >
            Refresh MEDORA
          </button>
        </main>
      )
    }
    return this.props.children
  }
}

export function AppRouter() {
  return (
    <RouteErrorBoundary>
      <RouterProvider router={router} />
    </RouteErrorBoundary>
  )
}
