# MEDORA

> For the doctor you're becoming.

MEDORA is a private medical education companion for one intended MBBS student. This
repository contains the React/Vite application, Supabase authentication, typed data
access, versioned schema migrations, RLS policies, a configurable curriculum
workspace, task planner, data-derived dashboard, revision and quiz workspace, private
birthday experience, and optional server-side AI tutor.

The product visual and interaction language is documented in
[`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md). It defines the semantic color tokens,
typography hierarchy, responsive rules, touch targets, and accessibility baseline
used by the authenticated workspace.

The repository contains no real recipient identity, birthday content, private photos,
production credentials, or deployed-project configuration. Production launch remains
blocked until the external Supabase, Auth, Storage, Cloudflare Pages, backup, and
trusted birthday setup gates in [`DEPLOYMENT.md`](./DEPLOYMENT.md) are completed.

## Prerequisites

- Node.js 24 or a compatible current LTS release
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

Suggested subjects are explicitly selectable examples only. MEDORA does not assert a
Russian university syllabus or automatically insert curriculum records.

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

## Stage 6 private birthday space

The authenticated `/app/birthday` route adds a private, server-released birthday
experience. `/app/memories` remains an authenticated compatibility route to the same
page. It includes:

- A graceful not-configured state when no trusted release has been provisioned.
- A timezone-labelled countdown based on one canonical `timestamptz` and the explicit
  IANA timezone stored in `birthday_settings`.
- A server-confirmed reveal state, a user-controlled letter opening action, and a plain
  text reading view with optional title, subtitle, and author fields.
- A private chronological memory gallery with captions, dates, optional images, a
  keyboard/touch-friendly full-size viewer, and recipient-side create/edit/delete.
- Generated private Storage object names, JPEG/PNG/WebP validation, a 10 MiB client
  limit, short-lived signed image URLs, and cleanup attempts on failed uploads or
  deletion.

The Stage 6 migration is:

```text
supabase/migrations/20261011000005_private_birthday.sql
```

It adds `birthday_settings.reveal_at`, letter presentation fields, a memory-to-media
relationship, a release-state RPC, release-gated RLS policies, and Storage policies
that require both the authenticated owner and a managed media row. The recipient has
read-only access to birthday settings metadata; direct browser writes to the
authoritative release timestamp and prepared letter are revoked.

### Trusted birthday setup

Do not put the intended account UUID, birthday date, timezone, letter, captions, or
photos in frontend code, migrations, Git, or `.env` files. Provision the intended
account through Supabase Auth with public registration disabled, then identify its
actual `auth.users.id` in a trusted administrative process. Copy
`supabase/birthday-setup.example.sql` into a private SQL-editor session, replace its
null/empty values with the explicitly selected IANA timezone, canonical release
instant, and manually prepared plain-text letter, and run it as a project-owner or
service-role operation. Do not commit the edited SQL.

The template upserts the one birthday settings row and updates the first existing
letter for that owner, so repeating the trusted setup does not create duplicate gift
letters. The recipient cannot use the application to change the release timestamp or
prepared letter. No date, timezone, name, letter, or memory has been invented in this
repository.

The countdown is presentation only. Before release, the database returns release
metadata but RLS hides letter rows, memory rows, personal media metadata, and personal
Storage objects. At and after the canonical server timestamp, the authenticated owner
can open the letter and use the private gallery. The application rechecks the release
RPC on load, periodically, and when opening the gift; browser clock changes cannot
grant content access.

The existing `private-media` bucket must remain non-public. Personal image uploads are
created as a managed `media_assets` row before the object upload, use generated UUID
paths below the authenticated user's UUID, and are displayed through five-minute
signed URLs. Storage policies reject public access, cross-user paths, unsupported
extensions, and personal objects before release. SVG and active file types are not
accepted by the memory UI.

## Stage 7 AI medical study tutor

The authenticated `/app/ai-tutor` route now contains a provider-independent tutor
client and a session-only conversation workspace. It supports:

- Educational chat with starter prompts for explanations, comparisons, revision guides,
  simpler terminology, practice questions, draft flashcards, and draft revision plans.
- Explicit subject and topic selection from the authenticated study workspace.
- First-year, gentle, and exam-review levels; concise, detailed, comparison, and
  revision formats.
- Optional user-pasted study material with a visible sending preview.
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
requests may still count toward the daily limit. The UI's other study and birthday
features do not depend on the tutor.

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
npm run build
npm audit --audit-level=high
```

`test:security` reports `SKIPPED` when its disposable-project variables are absent.
That is not a database-security pass. `test:security:required` fails when those
variables are absent and should be used by an authorized release/security job.

`test:db` executes the migrations and ownership/transaction checks against an embedded
PGlite PostgreSQL engine. It verifies PostgreSQL behavior, RLS/grants, review
idempotency, active-quiz answer privacy, duplicate submission handling, and historical
question snapshots, birthday release gating, recipient settings immutability, and
personal Storage policy behavior, but it is not a hosted Supabase Auth/PostgREST/
Storage deployment test. `test:security` remains the separate disposable hosted-project
test for those provider integrations.

Stage 7 unit tests cover tutor input/output schemas, patient-data and clinical-boundary
checks, unavailable configuration behavior, malformed artifact rejection, and the
database-backed quota migration contract. The Stage 8 security suite also exercises
every private table against synthetic owner, second-user, and anonymous PostgreSQL
identities. The Edge Function runtime and live provider inference require a disposable
Supabase project and explicitly configured provider; neither is claimed as executed
from this workspace.

## Current security boundary

RLS is the database authorization boundary; route guards are only user experience.
Every application table has RLS enabled, owner policies based on `auth.uid()`,
ownership-safe composite foreign keys, and anonymous table access revoked. The media
bucket is private and its policies require authenticated ownership, a user UUID path
prefix, a managed media row, and the birthday release state for personal objects.

The SQL has been executed by the embedded PostgreSQL test, but hosted Supabase Storage
`owner_id` behavior and provider-integration cross-user denial claims remain pending
genuine disposable-project execution. The
Supabase project owner/service role can bypass RLS at the infrastructure level; no
such key is present in the frontend or repository. Application-level encryption for
operator-blind private notes is not implemented.

The embedded database test does execute the SQL schema and affected RLS policies, but
does not emulate Supabase Storage or hosted Auth email delivery.

See [`DATABASE.md`](./DATABASE.md) and [`SECURITY.md`](./SECURITY.md) for details.
