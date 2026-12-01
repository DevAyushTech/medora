# MEDORA

> For the doctor you're becoming.

MEDORA is a private medical education companion for one intended MBBS student. This
repository contains the React/Vite application, Supabase authentication, typed data
access, versioned schema migrations, RLS policies, a configurable curriculum
workspace, task planner, data-derived dashboard, revision and quiz workspace, a full
ChuvSU General Medicine programme index, private notes and file library, per-project
workspaces, a six-year supplementary pathway, unified personal/PubMed/Bookshelf search,
a private PDF reader with local full-text search, interactive adult anatomy references,
visual learning resources, OSCE practice, educational medical calculators, an installable
PWA shell, and an optional server-side AI tutor.

The product visual and interaction language is documented in
[`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md). It defines the semantic color tokens,
typography hierarchy, responsive rules, touch targets, and accessibility baseline
used by the authenticated workspace.

The repository contains no production credentials or deployed-project configuration.
Production launch remains blocked until the external Supabase, Auth, Storage, Cloudflare
Pages, backup, and operational release gates in [`DEPLOYMENT.md`](./DEPLOYMENT.md)
are completed.

## Prerequisites

- Node.js 24.15.0 or newer (pinned in .nvmrc and package.json engines)
- npm 11 or compatible npm
- Git
- For local database verification: the official Supabase CLI and Docker

The current coding environment has Node, npm, and Git but does not have Docker,
`psql`, or the Supabase CLI. Embedded PGlite verifies migration, RLS, RPC, and policy
behavior in this workspace; hosted Supabase Auth, PostgREST, and Storage behavior is
not claimed as verified.

## Installation and environment

```bash
npm install
cp .env.example .env.local
```

Set only these browser-safe values in `.env.local`:

```text
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

The frontend rejects malformed URLs and non-publishable key formats. Never put a
service-role key, database password, AI secret, private key, or real credential in a
Vite environment variable. `.env.local` is ignored by Git; `.env.example` is not.

The browser client uses tab-scoped `sessionStorage` for the Supabase session. It does
not use `localStorage` for tokens or private content. This restores sessions across a
page refresh in the same tab but does not provide an HTTP-only-cookie boundary.

## Development

```bash
npm run dev
```

With no Supabase variables, the application shows an explicit unconfigured state and
does not create a fake session or expose the preview dashboard.

## Stage 4 study workspace

The authenticated application now includes:

- Dashboard metrics calculated from stored tasks, subjects, and topic states.
- Date and overdue handling in the user's configured timezone.
- Configurable subjects with descriptions, colors, archive/delete actions, and topics.
- Topic ordering and not-started/in-progress/completed states.
- Task creation, editing, deletion, completion/reopening, filters, priorities,
  due dates, optional due times, estimated duration, and recorded actual duration.
- A lightweight seven-day agenda rather than a large calendar dependency.
- Display-name, timezone, date-format, and week-start preferences.
- Loading, empty, validation, unauthorized, retry, and mutation-error states.

The current catalogue indexes 90 disciplines from the published Chuvash State
University 2025 General Medicine plan, with 79 direct official RPD links. On first
workspace setup MEDORA seeds 10 first-year foundation subjects, 131 topic nodes, 20
flashcards, 10 subject quizzes with 30 explained MCQs, and a weekday study roadmap.
The catalogue is a programme index, not a cohort-specific semester timetable. The
public plan does not publish the individual student's semester order; MEDORA does not
invent one. First-year guides are educational foundation material, not official
university lecture handouts.

The additive Stage 4 migration is:

```text
supabase/migrations/20261011000002_study_workspace_fields.sql
```

It adds subject metadata, topic status, task planning fields, task status compatibility
handling, and date preferences while retaining the existing ownership policies.

The follow-up integrity migration
`supabase/migrations/20261011000003_workspace_integrity.sql` adds strict timezone
validation, atomic topic reordering and atomic profile/preference saving, removes
unneeded write grants, and repairs private-storage ownership/path checks. Apply both
Stage 4 migrations in order.

## Stage 5 revision and quiz workspace

The authenticated application now includes:

- Flashcard creation, editing, deletion, safe plain-text rendering, subject/topic
  assignment, tags, flags, search, review-status filters, and shuffle.
- A dedicated daily review session with reveal, Again/Hard/Good/Easy ratings,
  persisted progress, retry-safe review writes, and honest empty/completion states.
- A deterministic SM-2-style educational scheduler with bounded ease and intervals.
- Authored quizzes with single-choice, multiple-select, and true/false questions.
- Question marks, explanations, configurable pass threshold, builder validation,
  editing, duplication workflow, and destructive confirmations.
- Quiz-taking with navigation, unanswered indicators, explicit final submission,
  deterministic database-side scoring from immutable question snapshots, result review,
  retakes, and attempt history.
- Dashboard revision counts from persisted due cards, new cards, daily reviews, and
  completed attempts.

The Stage 5 migration is:

```text
supabase/migrations/20261011000004_revision_quizzes.sql
```

It adds spaced-repetition state, tags, review idempotency, authored question metadata,
quiz attempt snapshots, answer privacy during active attempts, and transaction-safe
review/quiz RPCs. Apply it only after the Stage 3 and Stage 4 migrations.

The scheduler is an explainable educational method inspired by SM-2, not a clinically
validated or scientifically optimal system. Again resets to one day, Hard advances
conservatively, Good uses the bounded ease factor, and Easy uses a longer interval with
an ease bonus.

## Stage 6 private notes, file library and project workspaces

The authenticated application includes a private academic library and a separate
workspace for every project.

### Notes and course library

- The 90-subject ChuvSU General Medicine catalogue is indexed under My Subjects.
- Each subject receives its own folder with Lecture Notes, Practical & Lab,
  Exam Revision, and Official Course Materials subfolders.
- MEDORA automatically creates an official programme reference note for each subject.
  Where the published plan exposes a direct RPD link, the note and subject workspace
  link directly to it. Existing unfiled notes are moved into General Notes without
  changing their title or content.
- Ten first-year foundation study guides are preloaded with the mapped topic sequence
  and available recall prompts. The study catalogue and starter pack are versioned so
  a future reviewed content release can add new notes without overwriting a student's
  edits.
- Students can create nested folders, write private notes, and upload PDF, Office,
  image, text, MP3 audio, and archive files up to 50 MiB per file.
- Files larger than 6 MiB use chunked TUS uploads with retry delays and visible
  progress. Files are stored in the private-media bucket and opened through
  short-lived signed URLs.

### Project workspaces

- Every project has an independent folder tree; project documents and attachments
  cannot be moved across another user's project.
- New projects automatically receive Project Brief, Literature Review,
  Research Notes, Drafts, References, and Final Submission folders.
- Each folder starts with an editable writing template: brief, literature matrix,
  research log, writing outline, reference list, or final submission checklist.
- Users can create additional nested folders, write and edit project documents, and
  upload private project attachments.

The additive migration is:

supabase/migrations/20261201160200_notes_projects_workspace.sql

The migration adds owner-scoped note folders, project folders/documents, private file
metadata, composite ownership constraints, storage policies, and automatic project
folder/template provisioning. RLS, not route visibility, is the authorization boundary.
Files use generated owner-prefixed paths and signed URLs; the bucket remains private.

The public university plan provides a subject list and links to official RPD materials,
not a complete semester-by-semester topic syllabus for every cohort. MEDORA links to
the official course material instead of inventing missing topics. A weekly GitHub
Actions source watch checks the known subject titles and RPD links and opens a review
issue if the source drifts; it never silently rewrites academic content. Run
npm run curriculum:check to check the source manually. Course-specific lecture notes
and clinical requirements must be taken from the current RPD and instructor material.

## Stage 6.5 unified search, medical library and 3D anatomy

The authenticated workspace now includes three search destinations:

- **My MEDORA** searches the signed-in student's subjects, curriculum topics, first-year
  guides, private notes, project descriptions, project documents, and uploaded file names.
  Private workspace content stays behind Supabase authentication and RLS. Global search
  does not index PDF/Office bodies; opened PDFs have a separate in-browser text search.
- **PubMed research** searches biomedical publications through NCBI E-utilities.
- **Books & chapters** searches the NCBI Bookshelf catalogue through NCBI E-utilities.
  Only the query phrase is sent to NCBI; private notes, files and project content are
  never included in these external requests. Reuse rights vary by publication.

The Medical Library provides a curated set of OpenStax textbooks, NCBI Bookshelf,
PubMed, Europe PMC, WHO topic pages and ChuvSU official programme links. It links to
publisher/host pages; it does not redistribute copyrighted textbooks or claim that
every resource is free to reuse. PubMed abstracts can be selected and attached to AI
Tutor context; the selected abstract is sent only when the student submits a tutor prompt.

### Interactive 3D anatomy

The native Three.js viewer currently provides 2,827 selectable named structures across
seven lazily loaded model layers: skeletal, joints/ligaments, muscular, cardiovascular,
lymphatic, nervous, and organs/viscera. Students can search English and available Latin
names, select/highlight a structure, isolate it, show/hide systems, rotate, pan, zoom,
and reset the camera.

The native bundled model is one adult male reference atlas. An adult female Human Atlas
reference is embedded as a separate external viewer; its structure coverage differs and
is incomplete. A full-body paediatric 3D model is not yet available because no suitable
redistributable dataset with verified complete coverage has been established. The native
Z-Anatomy assets and derived structure manifest are distributed under CC BY-SA 4.0;
attribution, licence and model-scope notices are in public/anatomy/ASSET-CREDITS.md. The
source manifest can be regenerated with node scripts/build-anatomy-manifest.mjs.

The complete product scope, current gaps and next delivery phases are documented in
docs/A_TO_Z_PRODUCT_AUDIT.md.

## Stage 6.6 six-year pathway, visual labs, clinical practice and offline shell

The authenticated workspace now includes:

- **Six-year pathway:** six navigable learning stages with subject themes and topic modules. This is a supplementary learning sequence, not a claim that MEDORA has verified every ChuvSU year/semester allocation. Official programme, plan, anatomy teaching, reading and exam links are provided alongside it.
- **Visual learning library:** Histology Guide and NUS Pathweb virtual teaching resources, plus embedded OpenStax Anatomy & Physiology and Microbiology chapters. These are hosted by their publishers/universities; access, licensing and network availability vary.
- **Clinical skills & OSCE:** nine general practice stations with step checklists, safety reminders, common misses and source links. The checklists are not official ChuvSU marking schemes and require clinical educator review.
- **Medical calculators:** adult BMI, Mosteller BSA, MAP, pulse pressure and anion gap with optional albumin correction. Inputs are not saved; these tools are educational only and do not provide diagnosis, treatment or drug dosing.
- **Private PDF reader:** PDFs opened from Notes use PDF.js inside MEDORA with page navigation and browser-local full-text search over embedded text. Scanned image-only PDFs need OCR. The PDF and search terms are not sent to an external search provider.
- **Installable PWA shell:** manifest, install prompt and service worker cache the application shell and public anatomy assets on demand. Private notes, uploads, auth tokens and account data are deliberately not cached, so full study functionality still requires a network connection.
- **Female anatomy reference:** the adult female Human Atlas viewer is embedded in MEDORA. It is a separate external atlas with incomplete coverage; the native bundled 3D atlas remains an adult male model. No complete paediatric 3D body model is included yet.
- **Muscle study:** selecting a muscular structure offers an in-app NCBI Bookshelf search for origin, insertion and action references; a complete reviewed O/I/A dataset is not yet included.

No new Supabase migration or Cloudflare secret is required for these additions. The new PWA files are served from the existing Pages build output. Keep the existing Cloudflare Pages ↔ GitHub integration and environment values unchanged.

## Legacy birthday schema

Birthday Space has been removed from the application routes, navigation, and client
feature code. Historical Supabase tables, migrations, and release-gated storage
policies are retained so any existing private records are not destroyed. No birthday
records or media are loaded into the current app experience or deleted by this change.

## Stage 7 AI medical study tutor

The authenticated `/app/ai-tutor` route now contains a provider-independent tutor
client and a session-only conversation workspace. It supports:

- Educational chat with starter prompts for explanations, comparisons, revision guides,
  simpler terminology, practice questions, draft flashcards, and draft revision plans.
- Explicit subject and topic selection from the authenticated study workspace.
- First-year, gentle, and exam-review levels; concise, detailed, comparison, and
  revision formats.
- Optional user-pasted study material with a visible sending preview.
- Search PubMed from the tutor context panel and attach a selected article abstract as source [S1]. The query goes to NCBI; the abstract is sent to the configured AI provider only when the student submits a tutor prompt. The tutor is explicitly told not to claim it read the full article.
- Validated AI practice questions and editable draft flashcards.
- Explicit approval before generated flashcards are saved through the existing
  flashcard data-access layer.
- No automatic task creation, task movement, task deletion, quiz creation, or
  overwrite of existing study records.
- Educational boundary checks for patient-identifiable data, diagnosis, treatment,
  urgent-symptom, and individualized-dose requests.
- Copy, retry, cancellation, new-conversation, loading, quota, and unavailable states.

MEDORA does not persist tutor conversations in this first version. Browser history is
session state and disappears on refresh. The prompt and selected context may leave
MEDORA only when the explicitly configured provider request is made. The provider's
own retention and data-handling policy must be reviewed separately; this repository
does not claim zero retention or a particular provider privacy guarantee.

### AI server architecture and setup

The secure server runtime is an authenticated Supabase Edge Function:

```text
supabase/functions/medora-tutor/index.ts
supabase/functions/medora-tutor/config.ts
supabase/functions/medora-tutor/provider.ts
supabase/functions/medora-tutor/prompts.ts
supabase/functions/_shared/tutor-contracts.ts
supabase/functions/_shared/tutor-safety.ts
```

The function uses a bounded provider strategy. Groq is the primary OpenAI-compatible
Chat Completions adapter when `AI_TUTOR_PROVIDER=groq`; OpenRouter is attempted at most
once as a fallback for transient provider failures or invalid generated artifacts. The
browser cannot choose the upstream URL, provider, model, or API key. Provider
credentials are not configured in this repository, and live inference has not been
tested here.

Apply the Stage 7 migration after the earlier migrations:

```text
supabase/migrations/20261011000006_ai_tutor_usage.sql
```

It creates `tutor_access`, daily usage counters, short-lived request leases, and
service-role-only reservation/completion RPCs. Counts and character/token totals are
stored; prompt text, study excerpts, conversation history, and provider responses are
not stored.

The Edge Function validates the Supabase Auth token, re-fetches selected subject,
topic, and task records through a user-scoped client, rejects malformed or oversized
requests, applies the safety boundary before provider use, reserves quota through the
service-side RPC, applies a timeout, validates provider output, and returns safe error
messages. It never logs full prompts or provider diagnostics.

The function requires these server-side secrets/environment values. They must be set
with the Supabase secrets mechanism, never in `.env`, `VITE_` variables, frontend code,
or Git. With Groq primary, both provider credentials should be configured:

```text
AI_TUTOR_PROVIDER=groq
GROQ_API_KEY=
GROQ_MODEL=<validated-groq-model-id>
AI_TUTOR_API_KEY=<existing-openrouter-key>
AI_TUTOR_MODEL=<validated-openrouter-model-id>
AI_TUTOR_ALLOWED_ORIGIN=https://your-authorized-app-origin.example
AI_TUTOR_MAX_INPUT_CHARACTERS=24000
AI_TUTOR_MAX_OUTPUT_TOKENS=1600
AI_TUTOR_DAILY_LIMIT=20
AI_TUTOR_MIN_INTERVAL_SECONDS=3
SUPABASE_SERVICE_ROLE_KEY=
```

`SUPABASE_URL` and `SUPABASE_ANON_KEY` are also required by the Edge Function runtime
if they are not supplied automatically by the deployed Supabase environment. The
service-role key is server-only; it is never accepted by the browser. The function
must retain normal Supabase JWT gateway protection; do not publish it as an
unauthenticated proxy.

Example trusted deployment steps, after reviewing the provider's current terms and
pricing, are:

```bash
supabase secrets set AI_TUTOR_PROVIDER=groq GROQ_API_KEY=... GROQ_MODEL=... \
  AI_TUTOR_API_KEY=... AI_TUTOR_MODEL=... \
  AI_TUTOR_ALLOWED_ORIGIN=http://localhost:5173 AI_TUTOR_DAILY_LIMIT=20 \
  AI_TUTOR_MAX_INPUT_CHARACTERS=24000 AI_TUTOR_MAX_OUTPUT_TOKENS=1600 \
  AI_TUTOR_MIN_INTERVAL_SECONDS=3
supabase functions deploy medora-tutor
```

The ellipsis above is a shell placeholder, not a value to commit. Provision access
separately in a trusted SQL session after identifying the intended account UUID:

```sql
insert into public.tutor_access(user_id, enabled)
values ('<intended-auth-user-uuid>', true)
on conflict (user_id) do update set enabled = excluded.enabled;
```

Do not add that UUID to source control. Until the function, server secrets, migration,
and trusted access row exist, the UI intentionally reports that the tutor is
unavailable; it does not simulate an answer.

The default quota is 20 requests per UTC day, with a three-second minimum interval and
one active 60-second lease per owner. These values are server-bounded. A provider
fallback does not reserve quota again or finalize usage again: one logical request has
one reservation and one finalization even when both upstream providers are attempted. A
reservation is made before provider use to control abuse and cost; failed or cancelled provider
requests may still count toward the daily limit. The UI's study, notes, and project workspaces do not depend on the tutor.

## Supabase setup

### Local disposable project

1. Install the official Supabase CLI using the current instructions at
   <https://supabase.com/docs/guides/cli>.
2. Install and start Docker Desktop or another supported Docker runtime.
3. From this repository, run:

   ```bash
   supabase start
   supabase db reset
   ```

4. Use the local URL and publishable key printed by `supabase status` in `.env.local`.
5. Configure local Auth email delivery through the CLI's Mailpit instance. Do not
   send test mail to a real address.

The migration files are under `supabase/migrations/`. They have not been applied to a
hosted or local Supabase project from this workspace because the required local tooling
is unavailable; `npm run test:db` executes them against embedded PGlite.

### Disposable hosted project

For a hosted test project, create a separate non-production Supabase project, apply
the migrations with the Supabase CLI or SQL editor, and configure the Auth URL allow
list for the local Vite URL. Do not use production credentials or private content.

Disable public registration in the Auth settings. Provision two disposable,
email-verified test users through the Supabase dashboard. The `on_auth_user_created`
trigger creates their empty profile and preference records.

The intended production account will later be provisioned through the Supabase
dashboard or an explicitly documented trusted process. There is no signup screen,
guest account, hidden administrator route, or application backdoor.

## Authentication flows

Implemented routes and behavior:

- `/login` — provisioned email/password sign-in only
- `/auth/reset-password` — password reset request with non-enumerating confirmation
- `/auth/callback` — one-time PKCE code exchange
- `/auth/update-password` — authenticated recovery password update
- `/app/*` — protected application routes

The provider restores and revalidates sessions with Supabase Auth and verifies that a
profile exists before rendering private routes. Unconfigured, expired, invalid, and
unprovisioned states receive safe error messages.

## RLS and private storage verification

Static policy-contract tests run as part of `npm run test`, but they do not prove
PostgreSQL behavior. To run the genuine disposable two-user checks, provision two
test users and set these variables in the shell only:

```text
MEDORA_TEST_SUPABASE_URL=
MEDORA_TEST_SUPABASE_PUBLISHABLE_KEY=
MEDORA_TEST_USER_A_EMAIL=
MEDORA_TEST_USER_A_PASSWORD=
MEDORA_TEST_USER_B_EMAIL=
MEDORA_TEST_USER_B_PASSWORD=
```

Then run the local/disposable-project check:

```bash
npm run test:security
```

For a release gate, use the required variant. It fails instead of silently skipping
when the disposable-project variables are absent:

```bash
npm run test:security:required
```

The script creates disposable rows as user A and checks that user B cannot read,
update, delete, forge ownership, cross-link a topic, or download user A's private
storage object or create a signed URL for it. It also confirms User A can use a
short-lived signed URL and cleans up the created subject and object. The script has not run
in this workspace because no disposable Supabase environment exists here.

## Quality checks

```bash
npm run typecheck
npm run lint
npm run test
npm run test:db
npm run test:security
npm run format:check
npm run curriculum:check
npm run build
npm audit --audit-level=high
```

`test:security` reports `SKIPPED` when its disposable-project variables are absent.
That is not a database-security pass. `test:security:required` fails when those
variables are absent and should be used by an authorized release/security job.

`test:db` executes the migrations and ownership/transaction checks against an embedded
PGlite PostgreSQL engine. It verifies PostgreSQL behavior, RLS/grants, review
idempotency, active-quiz answer privacy, duplicate submission handling, and historical
question snapshots, legacy birthday release gating, notes/project ownership, private
workspace Storage policies, and automatic project folder/template provisioning, but it
is not a hosted Supabase Auth/PostgREST/Storage deployment test. `test:security` remains the separate disposable hosted-project
test for those provider integrations.

Stage 7 unit tests cover tutor input/output schemas, patient-data and clinical-boundary
checks, unavailable configuration behavior, malformed artifact rejection, and the
database-backed quota migration contract. The private workspace suite also exercises
owner isolation, cross-user file access, automatic project templates, and the official
subject-folder catalogue against synthetic PostgreSQL identities. The Edge Function runtime and live provider inference require a disposable
Supabase project and explicitly configured provider; neither is claimed as executed
from this workspace.

## Current security boundary

RLS is the database authorization boundary; route guards are only user experience.
Every application table has RLS enabled, owner policies based on `auth.uid()`,
ownership-safe composite foreign keys, and anonymous table access revoked. The Storage bucket is private. Workspace attachments require an authenticated owner,
an owner-prefixed object path, a matching managed file record, and short-lived signed
URLs. Legacy birthday media retains its separate release-gated policies.

The SQL has been executed by the embedded PostgreSQL test, but hosted Supabase Storage
`owner_id` behavior and provider-integration cross-user denial claims remain pending
genuine disposable-project execution. The
Supabase project owner/service role can bypass RLS at the infrastructure level; no
such key is present in the frontend or repository. Application-level encryption for
operator-blind private notes is not implemented.

The embedded database test does execute the SQL schema and affected RLS policies, but
does not emulate Supabase Storage or hosted Auth email delivery.

See [`DATABASE.md`](./DATABASE.md) and [`SECURITY.md`](./SECURITY.md) for details.
