import {
  BookOpen,
  BrainCircuit,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Gift,
  Settings,
  Sparkles,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'

import { BrandMark } from './BrandMark'
import { cn } from '../../lib/cn'
import { authService } from '../../features/auth/service'
import { Button } from '../ui/Button'
import { ErrorMessage } from '../ui/ErrorMessage'

interface NavigationItem {
  label: string
  to: string
  icon: LucideIcon
}

const navigationItems: NavigationItem[] = [
  { label: 'Medical HQ', to: '/app', icon: Sparkles },
  { label: 'Curriculum', to: '/app/curriculum', icon: BookOpen },
  { label: 'Study plan', to: '/app/study-plan', icon: CalendarDays },
  { label: 'Flashcards', to: '/app/flashcards', icon: BrainCircuit },
  { label: 'Review today', to: '/app/flashcards/review', icon: ClipboardCheck },
  { label: 'Quizzes', to: '/app/quizzes', icon: ClipboardCheck },
  { label: 'Notes', to: '/app/notes', icon: FileText },
  { label: 'Birthday space', to: '/app/birthday', icon: Gift },
  { label: 'AI tutor', to: '/app/ai-tutor', icon: BrainCircuit },
  { label: 'Settings', to: '/app/settings', icon: Settings },
]

function navigationLink({ label, to, icon: Icon }: NavigationItem) {
  return (
    <NavLink
      end={to === '/app'}
      key={to}
      to={to}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal motion-reduce:transition-none',
          isActive
            ? 'bg-medical-sage text-clinical-navy'
            : 'text-ink/65 hover:bg-white hover:text-clinical-navy',
        )
      }
    >
      <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.9} />
      <span>{label}</span>
    </NavLink>
  )
}

export function AppShell() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  return (
    <div className="min-h-screen bg-warm-ivory text-ink">
      <a
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-clinical-navy px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-muted-teal"
        href="#main-content"
      >
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-ink/10 bg-[#f8f7f2] px-5 py-6 lg:flex lg:flex-col">
        <BrandMark showTagline />
        <div className="mt-10 flex-1">
          <p className="mb-3 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ink/45">
            Workspace
          </p>
          <nav aria-label="Primary navigation" className="space-y-1">
            {navigationItems.map(navigationLink)}
          </nav>
        </div>
        <div className="rounded-2xl border border-muted-teal/20 bg-white/70 p-4 text-xs leading-relaxed text-ink/60">
          <p className="font-semibold text-clinical-navy">Private workspace</p>
          <p className="mt-1">Your study, revision, and private birthday tools.</p>
        </div>
      </aside>

      <div className="lg:pl-72">
        <header className="border-b border-ink/10 bg-warm-ivory/90 px-4 py-4 backdrop-blur sm:px-8 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <BrandMark />
            <span className="rounded-full bg-medical-sage px-3 py-1 text-xs font-semibold text-clinical-navy">
              Private workspace
            </span>
          </div>
          <nav
            aria-label="Mobile navigation"
            className="mt-4 flex gap-2 overflow-x-auto pb-1"
          >
            {navigationItems.map(({ label, to }) => (
              <NavLink
                end={to === '/app'}
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'shrink-0 rounded-full border px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal',
                    isActive
                      ? 'border-clinical-navy bg-clinical-navy text-white'
                      : 'border-ink/10 bg-white text-ink/65',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main
          className="min-h-screen px-4 py-6 sm:px-8 sm:py-10"
          id="main-content"
          tabIndex={-1}
        >
          <div className="mx-auto max-w-6xl">
            <div className="mb-8 flex items-center gap-2 rounded-2xl border border-muted-teal/20 bg-soft-teal px-4 py-3 text-sm text-clinical-navy">
              <Sparkles aria-hidden="true" className="size-4 shrink-0" />
              <span>
                Signed-in workspace. Your study tools and private birthday space stay
                behind authentication.
              </span>
            </div>
            <div className="mb-6 space-y-3">
              <Button
                variant="secondary"
                disabled={pending}
                onClick={async () => {
                  setError('')
                  setPending(true)
                  try {
                    await authService.signOut()
                  } catch {
                    setError('Sign-out failed. Check your connection and try again.')
                  } finally {
                    setPending(false)
                  }
                }}
              >
                {pending ? 'Signing out…' : 'Sign out'}
              </Button>
              {error && <ErrorMessage>{error}</ErrorMessage>}
            </div>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
