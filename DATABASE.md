# MEDORA Database

## Migrations

- `20261011000000_secure_foundation.sql` creates the application schema, ownership-safe
  foreign keys, indexes, update timestamps, user provisioning trigger, grants, and RLS.
- `20261011000001_private_storage.sql` creates the non-public `private-media` bucket
  and owner/path-constrained Storage policies.
- `20261011000002_study_workspace_fields.sql` adds subject description/color, topic
  state, task description/due-time/status/duration/subject linkage, and date/week
  preferences. It preserves the existing `completed` task column through a sync
  trigger while the application uses the explicit status field.
- `20261011000003_workspace_integrity.sql` validates IANA timezones, provides atomic
  topic reordering and profile/preference saving RPCs, removes unsupported quiz write
  grants, and repairs inherited Storage policies.
- `20261011000004_revision_quizzes.sql` adds flashcard scheduling/tags/flags,
  idempotent review events, question types and marks, quiz snapshots, answer privacy,
  and owner-bound review/quiz RPCs.
- `20261011000005_private_birthday.sql` adds the canonical birthday release timestamp,
  letter presentation fields, memory image relationships, release-state RPC, and
  release-gated letter, memory, media metadata, and Storage policies.
- `20261011000006_ai_tutor_usage.sql` adds trusted tutor access provisioning, daily
  usage counters, short-lived request leases, and service-role-only quota RPCs. It
  stores accounting metadata only, never prompts or conversation history.
- `20261201160200_notes_projects_workspace.sql` adds curriculum seed tracking, owner-scoped
  note folders, projects, project folders/documents, workspace file metadata, folder
  ownership constraints, private Storage policies, a 50 MiB bucket limit, and an
  authenticated project-creation trigger that provisions six folders and six starter
  documents.

The migrations contain no personal data. They have not been applied to a hosted or
local Supabase project from the current workspace because Docker, `psql`, and the
Supabase CLI are unavailable. `npm run test:db` executes them in-process with PGlite,
including synthetic owner/second-user/anonymous isolation checks for every application
table. PGlite is not a hosted Supabase Auth, PostgREST, or Storage test.

The Stage 4 task migration uses composite foreign keys for both `subject_id` and
`topic_id`; when a topic is present, its subject must match the task subject. Existing
RLS policies continue to enforce the authenticated owner for the new fields.

The frontend uses the `reorder_topics` and `save_workspace_preferences` invoker RPCs
so multi-row ordering and profile/preferences changes are atomic. Both functions rely
on `auth.uid()` and retain RLS rather than using service-role privileges.

## Stage 5 revision transactions

Flashcard review writes are performed through `record_flashcard_review`. The function
locks the card, checks the authenticated owner and expected review version, validates
the rating, updates the schedule, and inserts an idempotent event in one transaction.
The browser supplies a stable event key on retry; a mismatched retry is rejected.

Quiz taking starts through `start_quiz_attempt`, which snapshots the authored questions
and hides correct answers. `save_quiz_answers` validates answer shape and saves drafts.
`submit_quiz_attempt` scores against the server-held snapshot, inserts answer snapshots,
and sets completion fields once. Repeated completion returns the original result.

The browser receives authored correct-answer fields only in the quiz builder. Active
quiz reads are restricted by an additional restrictive policy and the public RPC returns
question content without answer keys. Historical result reads use `get_quiz_attempt`.

## Legacy birthday release transactions (retained, not exposed)

`get_birthday_release_state` returns only recipient-owned release metadata and a
server-computed `released` value. The value is derived from `birthday_settings.reveal_at`
and PostgreSQL `now()`; the browser cannot provide an unlock flag or change the
authoritative timestamp. Recipient grants on `birthday_settings` are read-only, and
the trusted setup template is intentionally kept outside the migration directory.

Letter rows, personal memories, personal `media_assets`, and personal Storage objects
are all denied until `reveal_at <= now()` for the authenticated owner. Memories become
recipient-managed after release. Letter writes remain unavailable to the recipient;
the intended letter is provisioned through the reviewed trusted SQL process.

Memory image uploads create a generated UUID object path and a matching `media_assets`
row before upload. The browser validates JPEG, PNG, and WebP files up to 10 MiB, while
the private bucket and Storage policies remain authoritative. The UI uses five-minute
signed URLs and attempts to remove both Storage objects and metadata during replacement
and deletion. Database and Storage operations are separate services, so a provider
outage can still require a reviewed cleanup retry.

## Notes and project workspace

The notes/projects migration adds `note_folders`, `projects`, `project_folders`,
`project_documents`, `workspace_files`, and `curriculum_seed_state`; `private_notes`
receives an optional `folder_id` with a same-owner foreign key. Folder parent links and
project document/file links use composite ownership constraints.

On the first Notes visit, the client idempotently provisions the My Subjects tree for
the 90-entry official programme catalogue, four subfolders per subject, official
reference notes, and the mapped first-year study guides. Existing notes and edits are
not overwritten. New project rows trigger creation of Project Brief, Literature
Review, Research Notes, Drafts, References, and Final Submission folders, each with
an editable starter document. The trigger runs as the authenticated invoker and is
covered by the database authorization suite.

Workspace files use generated UUID-prefixed object names under the authenticated
owner's Storage folder. The private bucket accepts PDF, Word, PowerPoint, Excel, text,
Markdown, CSV, RTF, ZIP, JPEG, PNG, WebP, and MP3 files up to 50 MiB. Storage policies
require a matching owner-scoped `workspace_files` record for workspace access. The
browser uses short-lived signed URLs; uploads above 6 MiB use TUS chunking and retry.

## Stage 7 tutor usage and authorization

The browser calls only the authenticated `medora-tutor` Edge Function. It never sends a
provider request directly and has no provider secret. The function validates the Auth
token, uses a user-scoped client for selected subjects/topics/tasks, and uses a
server-only service-role client only for `reserve_tutor_request` and
`finish_tutor_request`. The service-role key is not present in frontend code.

`tutor_access` is intentionally not writable by authenticated users. A trusted setup
process must enable the intended account. `tutor_usage_daily` records request counts,
input/output character counts, and provider-reported token counts. `tutor_requests`
stores only request IDs, timestamps, leases, and terminal status. RLS is enabled and
all browser grants are revoked for the accounting tables.

The default server policy is 20 requests per UTC day, a three-second minimum interval,
and one 60-second active lease per owner. The server reserves quota before calling the
provider to prevent concurrent/replayed requests from creating uncontrolled usage.
Failed or cancelled provider calls may still consume the reserved request. No tutor
conversation tables exist in this version; browser conversation state is session-only.

## Tables

The schema includes profiles, preferences, subjects/topics, study tasks, private notes,
note folders, curriculum seed state, workspace file metadata, projects, project folders/
documents, flashcards and review events, quizzes/questions/attempts/responses, and
retained legacy birthday settings, letters, memories, and media metadata.

All user-owned tables have a `user_id` and a foreign key to `public.profiles`. Parent
relationships use composite `(user_id, parent_id)` foreign keys so a row from one
account cannot be attached to another account's subject, topic, quiz, question, or
attempt.

Several child records use `ON DELETE CASCADE` deliberately because their parent is
part of their ownership context. Account deletion therefore removes dependent private
records through the database foreign keys.

## RLS

RLS is enabled for every application table. Policies are explicit for each supported
operation and use `(select auth.uid())`. Updates validate both the existing owner and
the resulting owner through `USING` and `WITH CHECK` where updates are allowed. Notes,
projects, project folders/documents, file metadata, and seed state are owner-scoped;
composite foreign keys prevent cross-account parent or project references.

Immutable review events and quiz responses receive SELECT and INSERT policies only.
Anonymous access is revoked at the table level. No policy uses public access.

## Provisioning

An `auth.users` insert trigger creates an empty profile and preference record. Public
registration must be disabled in the Supabase Auth dashboard before release. The
application itself has no signup flow. Notes folders and official reference notes are
created idempotently on the first authenticated Notes visit. Project folders and their
starter documents are created by the project insert trigger.

## Storage

The `private-media` bucket is configured as non-public, with a 50 MiB limit and an
allow-list for PDF, Word, PowerPoint, Excel, text, Markdown, CSV, RTF, ZIP, JPEG, PNG,
WebP, and MP3 content. Workspace policies additionally require a matching owner-scoped
workspace_files metadata row. Storage policies require:

- Authenticated role
- `owner_id = auth.uid()`
- A first path segment equal to the authenticated UUID
- Exactly one generated filename below that folder
- An allowed extension for uploads

The storage policy has not been exercised against a live disposable project yet.
