-- MEDORA secure foundation
-- This migration creates application tables only. It contains no personal data.
-- Apply to a disposable project first; production application of migrations is a
-- separately documented, reviewed operation.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  university text not null default '' check (char_length(university) <= 200),
  program text not null default 'MBBS' check (char_length(program) <= 100),
  academic_year smallint not null default 1 check (academic_year between 1 and 10),
  teaching_language text not null default 'English' check (char_length(teaching_language) between 1 and 80),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  position integer not null default 0 check (position >= 0),
  archived boolean not null default false,
  exam_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, name)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 200),
  position integer not null default 0 check (position >= 0),
  confidence smallint not null default 0 check (confidence between 0 and 5),
  revision_days integer not null default 7 check (revision_days between 1 and 365),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, subject_id, title),
  foreign key (user_id, subject_id) references public.subjects(user_id, id) on delete cascade
);

create table public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  due_date date,
  completed boolean not null default false,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, topic_id) references public.topics(user_id, id) on delete cascade
);

create table public.private_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  body text not null check (char_length(body) <= 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, subject_id) references public.subjects(user_id, id) on delete cascade
);

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  topic_id uuid,
  front text not null check (char_length(trim(front)) between 1 and 10000),
  back text not null check (char_length(trim(back)) between 1 and 10000),
  due_at timestamptz not null default now(),
  interval_days integer not null default 0 check (interval_days between 0 and 36500),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, topic_id) references public.topics(user_id, id) on delete cascade
);

create table public.review_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  flashcard_id uuid not null,
  outcome text not null check (outcome in ('again', 'hard', 'good', 'easy')),
  reviewed_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, flashcard_id) references public.flashcards(user_id, id) on delete cascade
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  source text not null default 'personal' check (source in ('sample', 'imported', 'personal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, subject_id) references public.subjects(user_id, id) on delete cascade
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null,
  topic_id uuid,
  prompt text not null check (char_length(trim(prompt)) between 1 and 10000),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8),
  correct_index smallint not null check (correct_index >= 0 and correct_index < jsonb_array_length(options)),
  explanation text not null default '' check (char_length(explanation) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, id, quiz_id),
  foreign key (user_id, quiz_id) references public.quizzes(user_id, id) on delete cascade,
  foreign key (user_id, topic_id) references public.topics(user_id, id) on delete cascade
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, id, quiz_id),
  foreign key (user_id, quiz_id) references public.quizzes(user_id, id) on delete cascade
);

create table public.quiz_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null,
  attempt_id uuid not null,
  question_id uuid not null,
  selected_index smallint not null check (selected_index >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, attempt_id, question_id),
  foreign key (user_id, attempt_id, quiz_id) references public.quiz_attempts(user_id, id, quiz_id) on delete cascade,
  foreign key (user_id, question_id, quiz_id) references public.quiz_questions(user_id, id, quiz_id) on delete cascade
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 240),
  body text not null check (char_length(body) <= 100000),
  occurred_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 240),
  body text not null check (char_length(body) <= 200000),
  unlock_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.birthday_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  reveal_date date,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 80),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('study', 'personal')),
  extension text not null check (extension in ('jpg', 'png', 'webp', 'pdf', 'mp3')),
  storage_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (storage_path),
  check (split_part(storage_path, '/', 1) = user_id::text),
  check (array_length(string_to_array(storage_path, '/'), 1) = 2),
  check (split_part(storage_path, '/', 2) <> ''),
  check (storage_path !~ '[.][.]'),
  check (storage_path ~ ('^' || user_id::text || '/[^/]+[.]' || extension || '$'))
);

create index topics_user_subject_idx on public.topics(user_id, subject_id);
create index study_tasks_due_idx on public.study_tasks(user_id, due_date) where not completed;
create index private_notes_subject_idx on public.private_notes(user_id, subject_id);
create index flashcards_due_idx on public.flashcards(user_id, due_at) where not archived;
create index review_events_card_idx on public.review_events(user_id, flashcard_id, reviewed_at desc);
create index quiz_questions_quiz_idx on public.quiz_questions(user_id, quiz_id);
create index quiz_attempts_quiz_idx on public.quiz_attempts(user_id, quiz_id, created_at desc);
create index quiz_responses_attempt_idx on public.quiz_responses(user_id, attempt_id);
create index memories_date_idx on public.memories(user_id, occurred_on desc);
create index letters_unlock_idx on public.letters(user_id, unlock_at);
create index media_assets_purpose_idx on public.media_assets(user_id, purpose);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'user_preferences', 'subjects', 'topics', 'study_tasks',
    'private_notes', 'flashcards', 'review_events', 'quizzes', 'quiz_questions',
    'quiz_attempts', 'quiz_responses', 'memories', 'letters', 'birthday_settings',
    'media_assets'
  ] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', table_name || '_updated_at', table_name);
  end loop;
end $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public;
revoke all on function public.set_updated_at() from public;

-- RLS is enabled on every application table. Policies are intentionally explicit.
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.study_tasks enable row level security;
alter table public.private_notes enable row level security;
alter table public.flashcards enable row level security;
alter table public.review_events enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_responses enable row level security;
alter table public.memories enable row level security;
alter table public.letters enable row level security;
alter table public.birthday_settings enable row level security;
alter table public.media_assets enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy preferences_select_own on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy preferences_insert_own on public.user_preferences for insert to authenticated with check (user_id = (select auth.uid()));
create policy preferences_update_own on public.user_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_delete_own on public.user_preferences for delete to authenticated using (user_id = (select auth.uid()));

create policy subjects_select_own on public.subjects for select to authenticated using (user_id = (select auth.uid()));
create policy subjects_insert_own on public.subjects for insert to authenticated with check (user_id = (select auth.uid()));
create policy subjects_update_own on public.subjects for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy subjects_delete_own on public.subjects for delete to authenticated using (user_id = (select auth.uid()));

create policy topics_select_own on public.topics for select to authenticated using (user_id = (select auth.uid()));
create policy topics_insert_own on public.topics for insert to authenticated with check (user_id = (select auth.uid()));
create policy topics_update_own on public.topics for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy topics_delete_own on public.topics for delete to authenticated using (user_id = (select auth.uid()));

create policy tasks_select_own on public.study_tasks for select to authenticated using (user_id = (select auth.uid()));
create policy tasks_insert_own on public.study_tasks for insert to authenticated with check (user_id = (select auth.uid()));
create policy tasks_update_own on public.study_tasks for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy tasks_delete_own on public.study_tasks for delete to authenticated using (user_id = (select auth.uid()));

create policy notes_select_own on public.private_notes for select to authenticated using (user_id = (select auth.uid()));
create policy notes_insert_own on public.private_notes for insert to authenticated with check (user_id = (select auth.uid()));
create policy notes_update_own on public.private_notes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notes_delete_own on public.private_notes for delete to authenticated using (user_id = (select auth.uid()));

create policy cards_select_own on public.flashcards for select to authenticated using (user_id = (select auth.uid()));
create policy cards_insert_own on public.flashcards for insert to authenticated with check (user_id = (select auth.uid()));
create policy cards_update_own on public.flashcards for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy cards_delete_own on public.flashcards for delete to authenticated using (user_id = (select auth.uid()));

create policy reviews_select_own on public.review_events for select to authenticated using (user_id = (select auth.uid()));
create policy reviews_insert_own on public.review_events for insert to authenticated with check (user_id = (select auth.uid()));

create policy quizzes_select_own on public.quizzes for select to authenticated using (user_id = (select auth.uid()));
create policy quizzes_insert_own on public.quizzes for insert to authenticated with check (user_id = (select auth.uid()));
create policy quizzes_update_own on public.quizzes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy quizzes_delete_own on public.quizzes for delete to authenticated using (user_id = (select auth.uid()));

create policy questions_select_own on public.quiz_questions for select to authenticated using (user_id = (select auth.uid()));
create policy questions_insert_own on public.quiz_questions for insert to authenticated with check (user_id = (select auth.uid()));
create policy questions_update_own on public.quiz_questions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy questions_delete_own on public.quiz_questions for delete to authenticated using (user_id = (select auth.uid()));

create policy attempts_select_own on public.quiz_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy attempts_insert_own on public.quiz_attempts for insert to authenticated with check (user_id = (select auth.uid()));
create policy attempts_update_own on public.quiz_attempts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy responses_select_own on public.quiz_responses for select to authenticated using (user_id = (select auth.uid()));
create policy responses_insert_own on public.quiz_responses for insert to authenticated with check (user_id = (select auth.uid()));

create policy memories_select_own on public.memories for select to authenticated using (user_id = (select auth.uid()));
create policy memories_insert_own on public.memories for insert to authenticated with check (user_id = (select auth.uid()));
create policy memories_update_own on public.memories for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy memories_delete_own on public.memories for delete to authenticated using (user_id = (select auth.uid()));

create policy letters_select_own on public.letters for select to authenticated using (user_id = (select auth.uid()));
create policy letters_insert_own on public.letters for insert to authenticated with check (user_id = (select auth.uid()));
create policy letters_update_own on public.letters for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy letters_delete_own on public.letters for delete to authenticated using (user_id = (select auth.uid()));

create policy birthday_select_own on public.birthday_settings for select to authenticated using (user_id = (select auth.uid()));
create policy birthday_insert_own on public.birthday_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy birthday_update_own on public.birthday_settings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy birthday_delete_own on public.birthday_settings for delete to authenticated using (user_id = (select auth.uid()));

create policy assets_select_own on public.media_assets for select to authenticated using (user_id = (select auth.uid()));
create policy assets_insert_own on public.media_assets for insert to authenticated with check (user_id = (select auth.uid()));
create policy assets_update_own on public.media_assets for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy assets_delete_own on public.media_assets for delete to authenticated using (user_id = (select auth.uid()));

revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_preferences, public.subjects, public.topics, public.study_tasks, public.private_notes, public.flashcards, public.quizzes, public.quiz_questions, public.quiz_attempts, public.memories, public.letters, public.birthday_settings, public.media_assets to authenticated;
grant select, insert on public.review_events, public.quiz_responses to authenticated;
