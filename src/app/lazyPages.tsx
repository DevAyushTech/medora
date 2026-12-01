import { lazy } from 'react'

export const DashboardPage = lazy(() =>
  import('../features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)
export const CurriculumPage = lazy(() =>
  import('../features/curriculum/CurriculumPage').then((module) => ({
    default: module.CurriculumPage,
  })),
)
export const SettingsPage = lazy(() =>
  import('../features/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
)
export const StudyPlanPage = lazy(() =>
  import('../features/study-plan/StudyPlanPage').then((module) => ({
    default: module.StudyPlanPage,
  })),
)
export const FlashcardsPage = lazy(() =>
  import('../features/flashcards/FlashcardsPage').then((module) => ({
    default: module.FlashcardsPage,
  })),
)
export const ReviewSessionPage = lazy(() =>
  import('../features/flashcards/ReviewSessionPage').then((module) => ({
    default: module.ReviewSessionPage,
  })),
)
export const QuizzesPage = lazy(() =>
  import('../features/quizzes/QuizzesPage').then((module) => ({
    default: module.QuizzesPage,
  })),
)
export const QuizBuilderPage = lazy(() =>
  import('../features/quizzes/QuizBuilderPage').then((module) => ({
    default: module.QuizBuilderPage,
  })),
)
export const QuizHistoryPage = lazy(() =>
  import('../features/quizzes/QuizHistoryPage').then((module) => ({
    default: module.QuizHistoryPage,
  })),
)
export const QuizResultsPage = lazy(() =>
  import('../features/quizzes/QuizResultsPage').then((module) => ({
    default: module.QuizResultsPage,
  })),
)
export const QuizTakePage = lazy(() =>
  import('../features/quizzes/QuizTakePage').then((module) => ({
    default: module.QuizTakePage,
  })),
)
export const TutorPage = lazy(() =>
  import('../features/tutor/TutorPage').then((module) => ({
    default: module.TutorPage,
  })),
)
export const NotesPage = lazy(() =>
  import('../features/notes/NotesPage').then((module) => ({
    default: module.NotesPage,
  })),
)
export const ProjectsPage = lazy(() =>
  import('../features/projects/ProjectsPage').then((module) => ({
    default: module.ProjectsPage,
  })),
)
export const SearchPage = lazy(() =>
  import('../features/search/SearchPage').then((module) => ({
    default: module.SearchPage,
  })),
)
export const LibraryPage = lazy(() =>
  import('../features/library/LibraryPage').then((module) => ({
    default: module.LibraryPage,
  })),
)
export const AnatomyPage = lazy(() =>
  import('../features/anatomy/AnatomyPage').then((module) => ({
    default: module.AnatomyPage,
  })),
)
export const SixYearPathwayPage = lazy(() =>
  import('../features/curriculum/SixYearPathwayPage').then((module) => ({
    default: module.SixYearPathwayPage,
  })),
)
export const VisualAtlasPage = lazy(() =>
  import('../features/visuals/VisualAtlasPage').then((module) => ({
    default: module.VisualAtlasPage,
  })),
)
export const ClinicalSkillsPage = lazy(() =>
  import('../features/clinical/ClinicalSkillsPage').then((module) => ({
    default: module.ClinicalSkillsPage,
  })),
)
export const MedicalToolsPage = lazy(() =>
  import('../features/tools/MedicalToolsPage').then((module) => ({
    default: module.MedicalToolsPage,
  })),
)
