import {
  BookOpen,
  Bone,
  BrainCircuit,
  CalendarDays,
  ClipboardCheck,
  FolderKanban,
  NotebookPen,
  GraduationCap,
  Microscope,
  Stethoscope,
  Calculator,
  Download,
  LogOut,
  LibraryBig,
  Search,
  Menu,
  Settings,
  Sparkles,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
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
  planned?: boolean
}

const navigationGroups: Array<{ label: string; items: NavigationItem[] }> = [
  {
    label: 'Today',
    items: [{ label: 'Medical HQ', to: '/app', icon: Sparkles }],
  },
  {
    label: 'Learn',
    items: [
      { label: 'Six-year pathway', to: '/app/pathway', icon: GraduationCap },
      { label: 'Curriculum', to: '/app/curriculum', icon: BookOpen },
      { label: 'Medical library', to: '/app/library', icon: LibraryBig },
      { label: 'Histology & pathology', to: '/app/visual-atlas', icon: Microscope },
      { label: '3D Anatomy', to: '/app/anatomy', icon: Bone },
      { label: 'Study plan', to: '/app/study-plan', icon: CalendarDays },
    ],
  },
  {
    label: 'Practice',
    items: [
      { label: 'Flashcards', to: '/app/flashcards', icon: BrainCircuit },
      { label: 'Review today', to: '/app/flashcards/review', icon: ClipboardCheck },
      { label: 'Quizzes', to: '/app/quizzes', icon: ClipboardCheck },
      {
        label: 'Clinical skills & OSCE',
        to: '/app/clinical-skills',
        icon: Stethoscope,
      },
      { label: 'Medical calculators', to: '/app/medical-tools', icon: Calculator },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { label: 'Notes & files', to: '/app/notes', icon: NotebookPen },
      { label: 'Projects', to: '/app/projects', icon: FolderKanban },
    ],
  },
  {
    label: 'Tools',
    items: [
      { label: 'Search', to: '/app/search', icon: Search },
      { label: 'AI tutor', to: '/app/ai-tutor', icon: BrainCircuit },
    ],
  },
  {
    label: 'Personal',
    items: [{ label: 'Settings', to: '/app/settings', icon: Settings }],
  },
]

function NavigationList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary navigation" className="space-y-6">
      {navigationGroups.map((group) => (
        <div key={group.label}>
          <p className="mb-2 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ink-muted">
            {group.label}
          </p>
          <div className="space-y-1">
            {group.items.map(({ label, to, icon: Icon, planned }) => (
              <NavLink
                aria-label={
                  planned ? `${label}. This route is not available yet` : label
                }
                end={to === '/app' || to === '/app/flashcards'}
                key={to}
                onClick={onNavigate}
                to={to}
                className={({ isActive }) =>
                  cn(
                    'group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-muted-teal motion-reduce:transition-none',
                    isActive
                      ? 'bg-medical-sage text-clinical-navy'
                      : 'text-ink-muted hover:bg-white hover:text-clinical-navy',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.9} />
                <span className="min-w-0 truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function AppShell() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false)
  const location = useLocation()
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    if (mainRef.current) mainRef.current.scrollTop = 0
    queueMicrotask(() => mainRef.current?.focus({ preventScroll: true }))
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!mobileNavigationOpen) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavigationOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [mobileNavigationOpen])

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
  }, [])

  async function installApp() {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  async function signOut() {
    setError('')
    setPending(true)
    try {
      await authService.signOut()
    } catch {
      setError('Sign-out failed. Check your connection and try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-warm-ivory text-ink">
      <a
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-clinical-navy px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:outline-2 focus:outline-offset-2 focus:outline-muted-teal"
        href="#main-content"
      >
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-border bg-surface-subtle px-4 py-6 lg:flex lg:flex-col">
        <BrandMark showTagline />
        <div className="mt-10 min-h-0 flex-1 overflow-y-auto pr-1">
          <NavigationList />
        </div>
        <div className="mt-5 rounded-2xl border border-muted-teal/20 bg-white/70 p-4 text-xs leading-relaxed text-ink-muted">
          <p className="font-semibold text-clinical-navy">Private workspace</p>
          <p className="mt-1">Your private medical study and revision workspace.</p>
          {installPrompt ? (
            <Button
              className="mt-3 w-full justify-center"
              onClick={() => void installApp()}
              variant="secondary"
            >
              <Download className="size-4" /> Install MEDORA
            </Button>
          ) : null}
          <Button
            className="mt-3 w-full justify-center"
            disabled={pending}
            onClick={() => void signOut()}
            variant="ghost"
          >
            <LogOut aria-hidden="true" className="size-4" />
            {pending ? 'Signing out…' : 'Sign out'}
          </Button>
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      </aside>

      <div className="lg:pl-64">
        <header
          aria-label="Workspace navigation"
          className="sticky top-0 z-20 border-b border-ink/10 bg-warm-ivory/95 px-4 py-3 backdrop-blur sm:px-8 lg:hidden"
          role="banner"
        >
          <div className="flex items-center justify-between gap-4">
            <BrandMark />
            <Button
              aria-expanded={mobileNavigationOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileNavigationOpen ? 'Close navigation' : 'Open navigation'}
              onClick={() => setMobileNavigationOpen((open) => !open)}
              variant="ghost"
            >
              {mobileNavigationOpen ? (
                <X aria-hidden="true" />
              ) : (
                <Menu aria-hidden="true" />
              )}
            </Button>
          </div>
          {mobileNavigationOpen && (
            <div
              className="mt-4 max-h-[min(70svh,42rem)] overflow-y-auto overscroll-contain border-t border-ink/10 pt-4"
              id="mobile-navigation"
            >
              <NavigationList onNavigate={() => setMobileNavigationOpen(false)} />
              <div className="mt-6 border-t border-ink/10 pt-4">
                {installPrompt ? (
                  <Button
                    className="mb-2 w-full justify-center"
                    onClick={() => void installApp()}
                    variant="secondary"
                  >
                    <Download className="size-4" /> Install MEDORA
                  </Button>
                ) : null}
                <Button
                  className="w-full justify-center"
                  disabled={pending}
                  onClick={() => void signOut()}
                  variant="ghost"
                >
                  <LogOut aria-hidden="true" className="size-4" /> Sign out
                </Button>
                {error && (
                  <div className="mt-3">
                    <ErrorMessage>{error}</ErrorMessage>
                  </div>
                )}
              </div>
            </div>
          )}
        </header>

        <main
          aria-busy={pending}
          className="safe-area-bottom min-h-screen px-4 py-5 sm:px-6 sm:py-6"
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
        >
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
