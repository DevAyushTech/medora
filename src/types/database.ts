// Hand-maintained Stage 6 schema contract. Regenerate against a disposable migrated
// Supabase project before release; no database has been contacted to generate this.
type Timestamps = { created_at: string; updated_at: string }
type Owned = Timestamps & { id: string; user_id: string }
export type SubjectColor = 'navy' | 'sage' | 'teal' | 'sand' | 'plum'
export type TopicStatus = 'not_started' | 'in_progress' | 'completed'
export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type TaskPriority = 'low' | 'medium' | 'high'
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy'
export type QuizQuestionType = 'single_choice' | 'multiple_select' | 'true_false'
export type BirthdayReleaseState = {
  configured: boolean
  reveal_at: string | null
  timezone: string | null
  released: boolean
}
type Definition<Row, Required extends keyof Row> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: []
}

export type Profile = Timestamps & { id: string; display_name: string }
export type Subject = Owned & {
  name: string
  description: string
  color: SubjectColor
  position: number
  archived: boolean
  exam_date: string | null
}
export type Topic = Owned & {
  subject_id: string
  title: string
  position: number
  confidence: number
  revision_days: number
  archived: boolean
  status: TopicStatus
}
export type StudyTask = Owned & {
  subject_id: string | null
  topic_id: string | null
  title: string
  description: string
  due_date: string | null
  due_time: string | null
  completed: boolean
  status: TaskStatus
  priority: TaskPriority
  estimated_minutes: number | null
  actual_minutes: number | null
}
export type PrivateNote = Owned & {
  subject_id: string | null
  folder_id: string | null
  title: string
  body: string
}

export type CurriculumSeedState = {
  user_id: string
  seed_key: string
  completed_at: string
}

export type NoteFolder = Owned & {
  parent_id: string | null
  name: string
  position: number
}

export type Project = Owned & {
  title: string
  description: string
  status: 'planning' | 'in_progress' | 'review' | 'completed' | 'archived'
  due_date: string | null
  position: number
}

export type ProjectFolder = Owned & {
  project_id: string
  parent_id: string | null
  name: string
  position: number
}

export type ProjectDocument = Owned & {
  project_id: string
  folder_id: string | null
  title: string
  body: string
  position: number
}

export type WorkspaceFile = Owned & {
  note_folder_id: string | null
  project_folder_id: string | null
  file_name: string
  mime_type: string
  byte_size: number
  storage_path: string
}
export type Flashcard = Owned & {
  subject_id: string | null
  topic_id: string | null
  front: string
  back: string
  tags: string[]
  flagged: boolean
  repetition: number
  ease_factor: number
  next_review_date: string
  last_reviewed_at: string | null
  review_version: number
  due_at: string
  interval_days: number
  archived: boolean
}
export type ReviewEvent = {
  id: string
  user_id: string
  flashcard_id: string
  outcome: ReviewRating
  reviewed_at: string
  reviewed_on: string
  client_event_id: string
  previous_interval_days: number
  next_interval_days: number
  next_review_date: string
}
export type QuizResponse = {
  created_at: string
  id: string
  user_id: string
  quiz_id: string | null
  attempt_id: string
  question_id: string
  selected_index: number | null
  selected_indices: number[]
  prompt_snapshot: string
  options_snapshot: string[]
  correct_indices_snapshot: number[]
  explanation_snapshot: string
  marks_snapshot: number
  is_correct: boolean
  awarded_marks: number
}

export type Quiz = Owned & {
  subject_id: string | null
  title: string
  description: string
  source: 'sample' | 'imported' | 'personal'
  pass_threshold: number
}
export type QuizQuestion = Owned & {
  quiz_id: string
  topic_id: string | null
  question_type: QuizQuestionType
  prompt: string
  options: string[]
  correct_index: number
  correct_indices: number[]
  explanation: string
  marks: number
  position: number
}
export type QuizAttempt = Owned & {
  quiz_id: string | null
  started_at: string
  completed_at: string | null
  score: number | null
  max_score: number | null
  percentage: number | null
  passed: boolean | null
}
export type Memory = Owned & {
  title: string
  body: string
  occurred_on: string
  media_asset_id: string | null
}
export type Letter = Owned & {
  title: string
  body: string
  author: string
  subtitle: string
  unlock_at: string | null
  completed_at: string | null
}
export type MediaAsset = Owned & {
  purpose: 'study' | 'personal'
  extension: 'jpg' | 'png' | 'webp' | 'pdf' | 'mp3'
  storage_path: string
}
export type TutorAccess = { user_id: string; enabled: boolean }
export type TutorUsageDaily = {
  user_id: string
  usage_date: string
  request_count: number
  input_characters: number
  output_characters: number
  input_tokens: number
  output_tokens: number
}
export type TutorRequestRecord = {
  user_id: string
  request_id: string
  started_at: string
  lease_until: string
  status: 'reserved' | 'succeeded' | 'failed' | 'cancelled'
}

export type Database = {
  public: {
    Tables: {
      profiles: Definition<Profile, 'id'>
      user_preferences: Definition<
        Owned & {
          university: string
          program: string
          academic_year: number
          teaching_language: string
          timezone: string
          date_format: 'long' | 'short' | 'iso'
          week_start: number
        },
        'user_id'
      >
      subjects: Definition<Subject, 'user_id' | 'name'>
      topics: Definition<Topic, 'user_id' | 'subject_id' | 'title'>
      study_tasks: Definition<StudyTask, 'user_id' | 'title'>
      private_notes: Definition<PrivateNote, 'user_id' | 'title'>
      curriculum_seed_state: Definition<CurriculumSeedState, 'user_id' | 'seed_key'>
      note_folders: Definition<NoteFolder, 'user_id' | 'name'>
      projects: Definition<Project, 'user_id' | 'title'>
      project_folders: Definition<ProjectFolder, 'user_id' | 'project_id' | 'name'>
      project_documents: Definition<ProjectDocument, 'user_id' | 'project_id' | 'title'>
      workspace_files: Definition<
        WorkspaceFile,
        'user_id' | 'file_name' | 'mime_type' | 'byte_size' | 'storage_path'
      >
      flashcards: Definition<Flashcard, 'user_id' | 'front' | 'back'>
      review_events: Definition<ReviewEvent, 'user_id' | 'flashcard_id' | 'outcome'>
      quizzes: Definition<Quiz, 'user_id' | 'title'>
      quiz_questions: Definition<
        QuizQuestion,
        'user_id' | 'quiz_id' | 'prompt' | 'options' | 'correct_index'
      >
      quiz_attempts: Definition<QuizAttempt, 'user_id' | 'quiz_id'>
      quiz_responses: Definition<
        QuizResponse,
        'user_id' | 'quiz_id' | 'attempt_id' | 'question_id' | 'selected_index'
      >
      couple_spaces: Definition<
        { id: string; name: string; created_by: string; created_at: string },
        'created_by'
      >
      couple_space_members: Definition<
        {
          space_id: string
          user_id: string
          role: 'owner' | 'member'
          joined_at: string
        },
        'space_id' | 'user_id'
      >
      couple_memories: Definition<
        {
          id: string
          space_id: string
          author_id: string
          title: string
          body: string
          occurred_on: string
          image_path: string | null
          created_at: string
        },
        'space_id' | 'author_id' | 'title' | 'occurred_on'
      >
      couple_hearts: Definition<
        {
          id: string
          space_id: string
          sender_id: string
          kind: 'heart'
          created_at: string
        },
        'space_id' | 'sender_id'
      >
      couple_countdowns: Definition<
        {
          id: string
          space_id: string
          created_by: string
          title: string
          target_at: string
          timezone: string
          created_at: string
        },
        'space_id' | 'created_by' | 'title' | 'target_at'
      >
      memories: Definition<Memory, 'user_id' | 'title' | 'occurred_on'>
      letters: Definition<Letter, 'user_id' | 'title'>
      birthday_settings: Definition<
        Owned & {
          reveal_date: string | null
          reveal_at: string | null
          timezone: string
          completed_at: string | null
        },
        'user_id'
      >
      media_assets: Definition<MediaAsset, 'user_id' | 'purpose' | 'extension'>
      tutor_access: Definition<TutorAccess, 'user_id'>
      tutor_usage_daily: Definition<TutorUsageDaily, 'user_id' | 'usage_date'>
      tutor_requests: Definition<TutorRequestRecord, 'user_id' | 'request_id'>
    }
    Views: { [_ in never]: never }
    Functions: {
      reorder_topics: {
        Args: { target_subject: string; ordered_ids: string[] }
        Returns: undefined
      }
      save_workspace_preferences: {
        Args: {
          new_display_name: string
          new_timezone: string
          new_date_format: string
          new_week_start: number
        }
        Returns: undefined
      }
      record_flashcard_review: {
        Args: {
          target_card: string
          event_key: string
          review_session: string
          review_outcome: ReviewRating
          expected_version: number
        }
        Returns: ReviewEvent
      }
      submit_quiz_attempt: {
        Args: {
          target_attempt: string
          answers: unknown
        }
        Returns: unknown
      }
      start_quiz_attempt: {
        Args: { target_quiz: string; request_id: string }
        Returns: unknown
      }
      save_quiz_answers: {
        Args: { target_attempt: string; answers: unknown; expected_version: number }
        Returns: number
      }
      get_quiz_attempt: {
        Args: { target_attempt: string }
        Returns: unknown
      }
      get_birthday_release_state: {
        Args: Record<string, never>
        Returns: BirthdayReleaseState
      }
      duplicate_quiz: {
        Args: { target_quiz: string; request_id: string }
        Returns: string
      }
      reserve_tutor_request: {
        Args: {
          target_user: string
          target_request: string
          request_characters: number
          daily_limit: number
          min_interval_seconds: number
        }
        Returns: string
      }
      finish_tutor_request: {
        Args: {
          target_user: string
          target_request: string
          outcome: string
          output_chars: number
          input_token_count: number
          output_token_count: number
        }
        Returns: undefined
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
