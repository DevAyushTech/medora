import { Suspense, type ComponentType } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import type { RouteObject } from 'react-router-dom'

import { AppShell } from '../components/layout/AppShell'
import { LoadingState } from '../components/ui/LoadingState'
import { LoginPage } from '../features/auth/LoginPage'
import { NotFoundPage } from './NotFoundPage'
import { RequireAuth } from '../features/auth/AuthBoundary'
import { CallbackPage } from '../features/auth/CallbackPage'
import { ResetPasswordPage, UpdatePasswordPage } from '../features/auth/PasswordPages'
import {
  AnatomyPage,
  CurriculumPage,
  DashboardPage,
  FlashcardsPage,
  LibraryPage,
  NotesPage,
  ProjectsPage,
  QuizBuilderPage,
  QuizHistoryPage,
  QuizResultsPage,
  QuizTakePage,
  QuizzesPage,
  ReviewSessionPage,
  SearchPage,
  SettingsPage,
  StudyPlanPage,
  TutorPage,
  SixYearPathwayPage,
  VisualAtlasPage,
  ClinicalSkillsPage,
  MedicalToolsPage,
} from './lazyPages'

function lazyPage(Component: ComponentType) {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <LoadingState label="Loading workspace…" />
        </div>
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
          { path: 'ai-tutor', element: lazyPage(TutorPage) },
          { path: 'notes', element: lazyPage(NotesPage) },
          { path: 'projects', element: lazyPage(ProjectsPage) },
          { path: 'search', element: lazyPage(SearchPage) },
          { path: 'library', element: lazyPage(LibraryPage) },
          { path: 'anatomy', element: lazyPage(AnatomyPage) },
          { path: 'pathway', element: lazyPage(SixYearPathwayPage) },
          { path: 'visual-atlas', element: lazyPage(VisualAtlasPage) },
          { path: 'clinical-skills', element: lazyPage(ClinicalSkillsPage) },
          { path: 'medical-tools', element: lazyPage(MedicalToolsPage) },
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
