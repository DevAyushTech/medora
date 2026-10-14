import { Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import type { RouteObject } from 'react-router-dom'

import { AppShell } from '../components/layout/AppShell'
import { LoadingState } from '../components/ui/LoadingState'
import { LoginPage } from '../features/auth/LoginPage'
import { FeaturePlaceholderPage } from '../features/dashboard/FeaturePlaceholderPage'
import { NotFoundPage } from './NotFoundPage'
import { RequireAuth } from '../features/auth/AuthBoundary'
import { CallbackPage } from '../features/auth/CallbackPage'
import { ResetPasswordPage, UpdatePasswordPage } from '../features/auth/PasswordPages'
import {
  BirthdayPage,
  CurriculumPage,
  DashboardPage,
  FlashcardsPage,
  QuizBuilderPage,
  QuizHistoryPage,
  QuizResultsPage,
  QuizTakePage,
  QuizzesPage,
  ReviewSessionPage,
  SettingsPage,
  StudyPlanPage,
  TutorPage,
} from './lazyPages'

function lazyPage(Component: ComponentType) {
  return (
    <Suspense
      fallback={
        <main className="p-8">
          <LoadingState label="Loading workspace…" />
        </main>
      }
    >
      <Component />
    </Suspense>
  )
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/auth/reset-password',
    element: <ResetPasswordPage />,
  },
  {
    path: '/auth/update-password',
    element: <UpdatePasswordPage />,
  },
  {
    path: '/auth/callback',
    element: <CallbackPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/app',
        element: <AppShell />,
        children: [
          {
            index: true,
            element: lazyPage(DashboardPage),
          },
          {
            path: 'curriculum',
            element: lazyPage(CurriculumPage),
          },
          {
            path: 'study-plan',
            element: lazyPage(StudyPlanPage),
          },
          {
            path: 'flashcards',
            element: lazyPage(FlashcardsPage),
          },
          {
            path: 'flashcards/review',
            element: lazyPage(ReviewSessionPage),
          },
          {
            path: 'quizzes',
            element: lazyPage(QuizzesPage),
          },
          {
            path: 'quizzes/new',
            element: lazyPage(QuizBuilderPage),
          },
          {
            path: 'quizzes/:quizId/edit',
            element: lazyPage(QuizBuilderPage),
          },
          {
            path: 'quizzes/:quizId/take',
            element: lazyPage(QuizTakePage),
          },
          {
            path: 'quizzes/:quizId/results/:attemptId',
            element: lazyPage(QuizResultsPage),
          },
          {
            path: 'quizzes/:quizId/history',
            element: lazyPage(QuizHistoryPage),
          },
          {
            path: 'notes',
            element: (
              <FeaturePlaceholderPage
                title="Private notes"
                description="Private notes are not included in this release. This route does not load or store note content."
              />
            ),
          },
          { path: 'birthday', element: lazyPage(BirthdayPage) },
          { path: 'memories', element: lazyPage(BirthdayPage) },
          { path: 'ai-tutor', element: lazyPage(TutorPage) },
          {
            path: 'settings',
            element: lazyPage(SettingsPage),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]

export const router = createBrowserRouter(routes)
