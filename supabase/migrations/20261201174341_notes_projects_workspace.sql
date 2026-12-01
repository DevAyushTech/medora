-- MEDORA Notes & Projects workspace.
-- Additive only: preserve existing private notes, storage objects and user data.

create table public.curriculum_seed_state (
  user_id uuid not null references public.profiles(id) on delete cascade,
  seed_key text not null check (seed_key ~ '^[a-z0-9-]{3,80}$'),
  completed_at timestamptz not null default now(),
  primary key (user_id, seed_key)
);

-- Existing accounts already received the original Year 1 pack. Mark it so
-- deleted tasks/cards/quizzes are not silently recreated on every login.
insert into public.curriculum_seed_state(user_id, seed_key)
select user_id, 'medora-year1-study-kit-v1'
from public.flashcards
where tags @> array['medora-year1']::text[]
union
select user_id, 'medora-year1-study-kit-v1'
from public.quizzes
where title like 'Year 1%'
union
select user_id, 'medora-year1-study-kit-v1'
from public.study_tasks
where description like '%suggested study sequence%'
on conflict (user_id, seed_key) do nothing;

create table public.note_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 120),
  position integer not null default 0 check (position between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, parent_id)
    references public.note_folders(user_id, id)
    on delete set null (parent_id)
);

create unique index note_folders_name_idx
  on public.note_folders(user_id, coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));
create index note_folders_parent_idx on public.note_folders(user_id, parent_id, position);

alter table public.private_notes
  add column if not exists folder_id uuid;

alter table public.private_notes
  add constraint private_notes_folder_owner_fk
  foreign key (user_id, folder_id)
  references public.note_folders(user_id, id)
  on delete set null (folder_id);

create index if not exists private_notes_folder_idx
  on public.private_notes(user_id, folder_id, updated_at desc);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 180),
  description text not null default '' check (char_length(description) <= 4000),
  status text not null default 'in_progress'
    check (status in ('planning', 'in_progress', 'review', 'completed', 'archived')),
  due_date date,
  position integer not null default 0 check (position between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index projects_title_idx on public.projects(user_id, lower(title));
create index projects_status_idx on public.projects(user_id, status, position);

create table public.project_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null,
  parent_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 120),
  position integer not null default 0 check (position between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, project_id, id),
  unique (user_id, id),
  foreign key (user_id, project_id)
    references public.projects(user_id, id) on delete cascade,
  foreign key (user_id, project_id, parent_id)
    references public.project_folders(user_id, project_id, id)
    on delete set null (parent_id)
);
create unique index project_folders_name_idx
  on public.project_folders(
    user_id, project_id,
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(name)
  );
create index project_folders_parent_idx
  on public.project_folders(user_id, project_id, parent_id, position);

create table public.project_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid not null,
  folder_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  body text not null default '' check (char_length(body) <= 1000000),
  position integer not null default 0 check (position between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, project_id)
    references public.projects(user_id, id) on delete cascade,
  foreign key (user_id, project_id, folder_id)
    references public.project_folders(user_id, project_id, id)
    on delete set null (folder_id)
);
create index project_documents_folder_idx
  on public.project_documents(user_id, project_id, folder_id, position);

create table public.workspace_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  note_folder_id uuid,
  project_folder_id uuid,
  file_name text not null check (char_length(trim(file_name)) between 1 and 255)
    check (file_name ~* '[.](pdf|doc|docx|ppt|pptx|xls|xlsx|txt|md|csv|rtf|zip|jpg|jpeg|png|webp|mp3)$'),
  mime_type text not null check (mime_type in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/rtf',
    'application/zip',
    'image/jpeg',
    'image/png',
    'image/webp',
    'audio/mpeg'
  )),
  check (
    case lower(regexp_replace(file_name, '^.*[.]', ''))
      when 'pdf' then mime_type = 'application/pdf'
      when 'doc' then mime_type = 'application/msword'
      when 'docx' then mime_type = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      when 'ppt' then mime_type = 'application/vnd.ms-powerpoint'
      when 'pptx' then mime_type = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      when 'xls' then mime_type = 'application/vnd.ms-excel'
      when 'xlsx' then mime_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      when 'txt' then mime_type = 'text/plain'
      when 'md' then mime_type = 'text/markdown'
      when 'csv' then mime_type = 'text/csv'
      when 'rtf' then mime_type = 'application/rtf'
      when 'zip' then mime_type = 'application/zip'
      when 'jpg' then mime_type = 'image/jpeg'
      when 'jpeg' then mime_type = 'image/jpeg'
      when 'png' then mime_type = 'image/png'
      when 'webp' then mime_type = 'image/webp'
      when 'mp3' then mime_type = 'audio/mpeg'
      else false
    end
  ),
  byte_size bigint not null check (byte_size between 1 and 52428800),
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((note_folder_id is not null) <> (project_folder_id is not null)),
  check (split_part(storage_path, '/', 1) = user_id::text),
  check (array_length(string_to_array(storage_path, '/'), 1) = 2),
  check (storage_path !~ '[.][.]'),
  check (storage_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}[.](pdf|doc|docx|ppt|pptx|xls|xlsx|txt|md|csv|rtf|zip|jpg|jpeg|png|webp|mp3)$')),
  check (lower(regexp_replace(file_name, '^.*[.]', '')) = lower(regexp_replace(storage_path, '^.*[.]', ''))),
  foreign key (user_id, note_folder_id)
    references public.note_folders(user_id, id) on delete restrict,
  foreign key (user_id, project_folder_id)
    references public.project_folders(user_id, id) on delete restrict
);
create index workspace_files_notes_idx
  on public.workspace_files(user_id, note_folder_id, created_at desc)
  where note_folder_id is not null;
create index workspace_files_projects_idx
  on public.workspace_files(user_id, project_folder_id, created_at desc)
  where project_folder_id is not null;

-- Seed a consistent folder structure whenever a project is created.
create or replace function public.create_project_default_folders()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.project_folders(user_id, project_id, name, position)
  values
    (new.user_id, new.id, 'Project Brief', 0),
    (new.user_id, new.id, 'Literature Review', 1),
    (new.user_id, new.id, 'Research Notes', 2),
    (new.user_id, new.id, 'Drafts', 3),
    (new.user_id, new.id, 'References', 4),
    (new.user_id, new.id, 'Final Submission', 5)
  on conflict do nothing;

  insert into public.project_documents(
    user_id, project_id, folder_id, title, body, position
  )
  select
    new.user_id,
    new.id,
    folder.id,
    template.title,
    template.body,
    0
  from (
    values
      (
        'Project Brief',
        'Project brief template',
        E'# Project brief\n\n## Background\n\n## Problem statement\n\n## Aim\n\n## Objectives\n\n## Research question\n\n## Scope and limitations\n\n## Expected outcomes\n\n## Deliverables and timeline\n\n## Supervisor / course requirements'
      ),
      (
        'Literature Review',
        'Literature review matrix',
        E'# Literature review\n\nFor each source, record:\n- Full citation and DOI / URL\n- Research question and study design\n- Population / sample\n- Main findings\n- Strengths and limitations\n- Relevance to this project\n- Follow-up questions'
      ),
      (
        'Research Notes',
        'Research log template',
        E'# Research log\n\n**Date:**\n\n**Question:**\n\n**Source / material:**\n\n**Method:**\n\n**Observations:**\n\n**Interpretation:**\n\n**Next steps:**'
      ),
      (
        'Drafts',
        'Writing outline',
        E'# Working draft\n\n## Introduction\n\n## Background and rationale\n\n## Methods / approach\n\n## Main sections\n\n## Discussion\n\n## Conclusion\n\n## Items to verify'
      ),
      (
        'References',
        'Reference list template',
        E'# References\n\nFor each reference include authors, year, title, journal / publisher, volume, issue, pages, DOI or stable URL, and access date where relevant. Follow the citation style required by the course.'
      ),
      (
        'Final Submission',
        'Final submission checklist',
        E'# Final submission checklist\n\n- [ ] Confirm the latest assignment / supervisor requirements\n- [ ] Check structure, headings and word count\n- [ ] Verify every citation against the original source\n- [ ] Check tables, figures and appendices\n- [ ] Remove comments and draft placeholders\n- [ ] Review spelling, grammar and formatting\n- [ ] Confirm ethics / consent requirements where applicable\n- [ ] Export the required file format and verify the final file'
      )
  ) as template(folder_name, title, body)
  join public.project_folders as folder
    on folder.user_id = new.user_id
    and folder.project_id = new.id
    and folder.name = template.folder_name
  on conflict do nothing;

  return new;
end;
$$;
create trigger projects_default_folders
  after insert on public.projects
  for each row execute function public.create_project_default_folders();
revoke all on function public.create_project_default_folders() from public, anon;

-- Updated timestamps.
create trigger note_folders_updated_at before update on public.note_folders
  for each row execute function public.set_updated_at();
create trigger projects_updated_at before update on public.projects
  for each row execute function public.set_updated_at();
create trigger project_folders_updated_at before update on public.project_folders
  for each row execute function public.set_updated_at();
create trigger project_documents_updated_at before update on public.project_documents
  for each row execute function public.set_updated_at();
create trigger workspace_files_updated_at before update on public.workspace_files
  for each row execute function public.set_updated_at();

-- RLS: every workspace record is private to its owner.
alter table public.curriculum_seed_state enable row level security;
create policy curriculum_seed_state_select_own on public.curriculum_seed_state
  for select to authenticated using (user_id = (select auth.uid()));
create policy curriculum_seed_state_insert_own on public.curriculum_seed_state
  for insert to authenticated with check (user_id = (select auth.uid()));
grant select, insert on public.curriculum_seed_state to authenticated;

alter table public.note_folders enable row level security;
alter table public.projects enable row level security;
alter table public.project_folders enable row level security;
alter table public.project_documents enable row level security;
alter table public.workspace_files enable row level security;

create policy note_folders_select_own on public.note_folders
  for select to authenticated using (user_id = (select auth.uid()));
create policy note_folders_insert_own on public.note_folders
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy note_folders_update_own on public.note_folders
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy note_folders_delete_own on public.note_folders
  for delete to authenticated using (user_id = (select auth.uid()));

create policy projects_select_own on public.projects
  for select to authenticated using (user_id = (select auth.uid()));
create policy projects_insert_own on public.projects
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy projects_update_own on public.projects
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy projects_delete_own on public.projects
  for delete to authenticated using (user_id = (select auth.uid()));

create policy project_folders_select_own on public.project_folders
  for select to authenticated using (user_id = (select auth.uid()));
create policy project_folders_insert_own on public.project_folders
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy project_folders_update_own on public.project_folders
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy project_folders_delete_own on public.project_folders
  for delete to authenticated using (user_id = (select auth.uid()));

create policy project_documents_select_own on public.project_documents
  for select to authenticated using (user_id = (select auth.uid()));
create policy project_documents_insert_own on public.project_documents
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy project_documents_update_own on public.project_documents
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy project_documents_delete_own on public.project_documents
  for delete to authenticated using (user_id = (select auth.uid()));

create policy workspace_files_select_own on public.workspace_files
  for select to authenticated using (user_id = (select auth.uid()));
create policy workspace_files_insert_own on public.workspace_files
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy workspace_files_update_own on public.workspace_files
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy workspace_files_delete_own on public.workspace_files
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on
  public.note_folders, public.projects, public.project_folders,
  public.project_documents to authenticated;
grant update (name, position) on public.note_folders to authenticated;
grant update (title, description, status, due_date, position)
  on public.projects to authenticated;
grant update (name, position) on public.project_folders to authenticated;
grant update (project_id, folder_id, title, body, position)
  on public.project_documents to authenticated;
grant select, insert, update (file_name), delete on public.workspace_files to authenticated;
grant select, insert, update, delete on public.private_notes to authenticated;

-- Private study files: no public read access. File paths are opaque UUIDs under
-- the authenticated user's root; folder names are database metadata, not paths.
update storage.buckets
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/rtf',
      'application/zip',
      'image/jpeg',
      'image/png',
      'image/webp',
      'audio/mpeg'
    ]::text[]
where id = 'private-media';

create policy workspace_files_storage_select_own on storage.objects
for select to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](pdf|doc|docx|ppt|pptx|xls|xlsx|txt|md|csv|rtf|zip|jpg|jpeg|png|webp|mp3)$')
  and exists (
    select 1 from public.workspace_files file
    where file.user_id = (select auth.uid()) and file.storage_path = name
  )
);

create policy workspace_files_storage_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](pdf|doc|docx|ppt|pptx|xls|xlsx|txt|md|csv|rtf|zip|jpg|jpeg|png|webp|mp3)$')
  and exists (
    select 1 from public.workspace_files file
    where file.user_id = (select auth.uid()) and file.storage_path = name
  )
);

create policy workspace_files_storage_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and exists (
    select 1 from public.workspace_files file
    where file.user_id = (select auth.uid()) and file.storage_path = name
  )
)
with check (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and array_length(storage.foldername(name), 1) = 1
  and name ~ ('^' || (select auth.uid()::text) || '/[0-9a-f-]{36}[.](pdf|doc|docx|ppt|pptx|xls|xlsx|txt|md|csv|rtf|zip|jpg|jpeg|png|webp|mp3)$')
  and exists (
    select 1 from public.workspace_files file
    where file.user_id = (select auth.uid()) and file.storage_path = name
  )
);

create policy workspace_files_storage_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'private-media'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and exists (
    select 1 from public.workspace_files file
    where file.user_id = (select auth.uid()) and file.storage_path = name
  )
);
