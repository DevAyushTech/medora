# MEDORA external setup runbook

This runbook covers the external work still required after the local MEDORA
implementation. It is intentionally operational: every value in angle brackets is a
placeholder that must be supplied by the authorized operator in a private terminal or
dashboard. No project ID, hostname, date, account UUID, password, key, letter, photo,
or other personal content is known or recorded here.

## Safety and status conventions

- **Disposable/staging** means a separately named Supabase project with no production
  data and two disposable authenticated users. Use synthetic rows and a generated
  tiny image only.
- **Production** means the reviewed Supabase project and the reviewed Cloudflare Pages
  HTTPS origin. Do not substitute a preview URL for the production origin.
- **DESTRUCTIVE** commands are explicitly marked. Never run them against production
  unless the project owner has approved that exact target and a recovery plan.
- Do not put database passwords, Supabase access tokens, service-role keys, AI keys,
  user passwords, or private birthday content in this file, Git, Vite variables, or
  Cloudflare Pages variables.
- Do not enable public registration. MEDORA has no signup route; accounts must be
  provisioned through the reviewed Supabase Auth process.
- A command below is a procedure, not evidence that it has run. Record the actual
  output privately in the release record; do not paste secrets or private rows into
  that record.

## Repository facts used by this runbook

The repository root is the directory containing this file. The inspected repository
has:

- React/Vite application scripts in `package.json`; the production build is
  `npm run build` and writes `dist`.
- Browser configuration names exactly `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_PUBLISHABLE_KEY` from `.env.example`.
- No `supabase/config.toml` yet. The existing `supabase/migrations/` directory is
  present and contains the migrations listed below.
- No Cloudflare, Wrangler, Netlify, or Vercel deployment file and no deployment
  script. Cloudflare Pages Git integration is therefore the supported deployment
  path; do not invent a new package script or use an unpinned `npx wrangler` command.
- `public/_redirects` contains `/* /index.html 200`, and `public/_headers` supplies
  the production security headers. Vite copies both files to `dist`.
- `scripts/verify-rls.mjs` is the genuine hosted two-user test. It creates and removes
  synthetic database and Storage fixtures and requires the six `MEDORA_TEST_*`
  variables documented below.
- `npm run test:db` uses embedded PGlite. It does not prove hosted Supabase Auth,
  PostgREST, email, signed URLs, or Storage behavior.

The current workspace has not run the Supabase CLI, Docker, `psql`, or a hosted
project. Nothing in this runbook is a claim that an external step is complete.

## 1. Supabase CLI setup and migration procedure

### 1.1 Install prerequisites without changing the application

Install the official Supabase CLI using the current instructions at
<https://supabase.com/docs/guides/local-development/cli/getting-started>, and install
a supported Docker runtime for local Supabase. Use Node 24 and npm 11, matching the
repository prerequisite and CI configuration. Do not add the CLI to this application's
`package.json` unless a separate change is explicitly approved.

Verify the tools in a private terminal:

```bash
supabase --version
docker info
node --version
npm --version
```

Stop if the CLI is not current enough for the documented commands, Docker is not
running, or the operator cannot authenticate to the reviewed Supabase organization.

### 1.2 Initialize the local CLI configuration

Because this checkout has migrations but no `supabase/config.toml`, initialize the
existing Supabase directory once from the repository root:

```bash
supabase init
```

Do not use `supabase init --force` unless the owner has reviewed why an existing
configuration must be replaced. Do not run `supabase db pull`, `supabase migration
repair`, or `supabase db reset --linked` as a substitute for applying the repository
migrations; those commands can change migration history or remote schema.

### 1.3 Local disposable Supabase stack

This is optional for local PostgreSQL/migration work and is not the production
project.

```bash
supabase start
supabase status
supabase db reset
supabase migration list --local
```

**DESTRUCTIVE (local only):** `supabase db reset` discards the local database and
re-applies every file in `supabase/migrations/` in timestamp order. Never add
`--linked` or `--db-url` to this reset for a production project. When finished:

```bash
supabase stop
```

`supabase status` can display local database credentials, including a service-role
credential. Run it only in a private terminal, do not redirect or paste its output,
and do not use the service-role value in the browser. Also note a repository-specific
constraint: `src/lib/supabase/config.ts` accepts only a key matching
`sb_publishable_...`. Some CLI versions display only the legacy local `anon key` in
`supabase status`; that value is rejected by this frontend. Use local Supabase for
database/migration checks in that case, and use a disposable hosted project's
publishable key for browser and hosted Auth/RLS checks. Do not weaken the frontend
key validation to accommodate a legacy key.

The application-only local environment, if a compatible publishable key is available,
uses these exact names in `.env.local`:

```text
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<local-sb-publishable-key>
```

Never use `SUPABASE_SERVICE_ROLE_KEY` or the local service-role credential in
`.env.local`. `.env.local` is ignored by Git.

### 1.4 Migration inventory and order

The complete repository migration order is:

1. `20261011000000_secure_foundation.sql`
2. `20261011000001_private_storage.sql`
3. `20261011000002_study_workspace_fields.sql`
4. `20261011000003_workspace_integrity.sql`
5. `20261011000004_revision_quizzes.sql`
6. `20261011000005_private_birthday.sql`
7. `20261011000006_ai_tutor_usage.sql`
8. `20261013000007_memory_integrity.sql`

The files contain schema, RLS, RPC, and private `private-media` bucket policy changes;
they do not seed a recipient, birthday, letter, memory, photo, AI key, or production
account. Do not reorder, skip, squash, or manually mark these migrations as applied.

### 1.5 Apply to a disposable hosted project first

Log in interactively when the authorized operator is ready. The token is handled by
Supabase's credential storage; never put it in a command, shell history, file, or
runbook:

```bash
supabase login
supabase projects list
```

Use the dashboard procedure in section 2 to create and review a disposable project,
then identify its **Reference ID** as `<DISPOSABLE_PROJECT_REF>`. Link only that
project:

```bash
supabase link --project-ref <DISPOSABLE_PROJECT_REF>
supabase migration list --linked
supabase db push --dry-run
```

`supabase db push --dry-run` is the required no-write preview. Confirm that the
preview contains exactly the eight local migration timestamps above and no unexpected
remote migrations or schema operation. If the remote history is not empty or does not
match the local list, stop; do not use `supabase migration repair` without a separate
review of the remote history.

The CLI dry-run reports the pending migration set; it is not a substitute for reading
the SQL. Before approval, review all eight tracked files, run the repository's local
database checks, and, when Docker is available, optionally lint the local Supabase
database:

```bash
npm run test:db
supabase db lint --local --fail-on error
```

`supabase db lint --local` is a local no-write check after the local stack has been
started/reset. Do not treat a lint or dry-run as proof of hosted Auth, PostgREST, or
Storage behavior; the two-user hosted test remains required. There is no full SQL
preview script in this repository, so do not claim that `--dry-run` inspected provider
execution details that it did not show.

After the preview is reviewed and the disposable-project owner approves the change,
apply the migrations:

```bash
supabase db push
supabase migration list --linked
```

**REMOTE WRITE:** `supabase db push` changes the linked database. It is allowed for
the disposable project only at this stage. Verify that all eight timestamps are
reported as applied, the `private-media` bucket is non-public, and no personal rows
were created.

### 1.6 Production migration procedure (later, manual approval required)

Do not run this section until the disposable project passes the security, birthday,
restore, Auth, and frontend checks in this runbook.

```bash
supabase link --project-ref <PRODUCTION_PROJECT_REF>
supabase migration list --linked
supabase db push --dry-run
```

A project owner must compare the dry-run with the eight-file inventory and approve the
exact target. Only then may the owner run:

```bash
supabase db push
supabase migration list --linked
```

**PRODUCTION WRITE / STOP CONDITION:** Do not run `supabase db push` if the project
reference, migration history, dry-run, backup decision, or approval is uncertain. Do
not use `supabase db reset --linked`; that is a destructive remote reset, not a launch
step.

## 2. Create and identify a disposable test project

The project must be separate from production. Creating a hosted project is a manual
dashboard action and requires billing/organization approval; it was not performed
from this workspace.

1. In the Supabase dashboard, create a new project under the reviewed organization
   with a clearly disposable name such as `<MEDORA_DISPOSABLE_NAME>`. Do not use a
   production project, production account, production email, or personal content.
2. Record the dashboard's **Reference ID** privately as
   `<DISPOSABLE_PROJECT_REF>`. Confirm it against `supabase projects list` before
   linking. The project URL should be treated as a value, not guessed from a name.
3. In Authentication settings, disable public/new-user registration. Do not create
   the test accounts yet.
4. Link the CLI only after the reference ID has been independently checked, then run
   the dry-run and push commands from section 1.5.
5. After the migrations are applied, create two disposable, email-verified users,
   `<TEST_USER_A>` and `<TEST_USER_B>`, through the dashboard or another approved
   Auth process. Use synthetic test mailboxes and passwords held outside Git. The
   `on_auth_user_created` trigger from `20261011000000_secure_foundation.sql` should
   create an empty profile and preference row for each account; creating users before
   that migration is applied would not replay the trigger automatically.
6. In Storage, do not make the `private-media` bucket public. The bucket is created by
   migration `20261011000001_private_storage.sql`; after migration application,
   confirm its public flag is off and its name is exactly `private-media`.

### Migration-preview evidence

Before the disposable push, retain only non-secret evidence such as:

- the reviewed disposable project reference,
- the `supabase migration list --linked` table,
- the `supabase db push --dry-run` migration names,
- the dashboard setting showing registration disabled and `private-media` private.

Do not save database URLs containing passwords, Auth passwords, access tokens, service
keys, SQL exports, or private rows in the repository or a public build artifact.

## 3. Hosted RLS and private Storage test with two users

The repository already contains the test harness. It signs in as both users with the
public publishable key, creates only synthetic fixtures as User A, and checks User B
and anonymous access. It verifies that User B cannot read, update, delete, or forge
ownership; cannot attach a topic to User A's subject; and cannot download or sign a
URL for User A's private Storage object. It also verifies that User A can sign a
short-lived signed URL, and that the recipient cannot provision birthday settings.

Set the exact required variables in a shell-only environment. Use an approved local
secret mechanism for the two passwords; do not place their values in this document,
the command line, shell history, CI logs, or a `.env` file:

```bash
export MEDORA_TEST_SUPABASE_URL='https://<DISPOSABLE_PROJECT_REF>.supabase.co'
export MEDORA_TEST_SUPABASE_PUBLISHABLE_KEY='sb_publishable_<disposable-key>'
export MEDORA_TEST_USER_A_EMAIL='<disposable-user-a-email>'
export MEDORA_TEST_USER_A_PASSWORD='<supplied-out-of-band>'
export MEDORA_TEST_USER_B_EMAIL='<disposable-user-b-email>'
export MEDORA_TEST_USER_B_PASSWORD='<supplied-out-of-band>'
```

Do not use a service-role key for this test. The point is to exercise the browser
authorization boundary. Run the strict release-gate variant from the repository root:

```bash
npm run test:security:required
```

Expected pass evidence is exactly the final harness success message:

```text
PASSED: disposable two-user database and private-storage RLS checks.
```

The command must not say `SKIPPED`, and it must exit successfully. A failed cleanup,
missing user/profile, wrong key format, or any unexpected error is a failure, not a
reason to run the non-required variant. The non-required command is useful during
development but is not a release pass:

```bash
npm run test:security
```

After the test, independently verify in the disposable dashboard that the generated
subject, note, media metadata, and Storage object are gone. If cleanup is not
confirmed, delete only the disposable project or its synthetic fixtures through the
reviewed disposable-project process; never clean up by guessing at production IDs.
Unset shell variables when finished:

```bash
unset MEDORA_TEST_SUPABASE_URL MEDORA_TEST_SUPABASE_PUBLISHABLE_KEY \
  MEDORA_TEST_USER_A_EMAIL MEDORA_TEST_USER_A_PASSWORD \
  MEDORA_TEST_USER_B_EMAIL MEDORA_TEST_USER_B_PASSWORD
```

### What this test does not prove

`npm run test:security:required` proves the hosted Supabase client path for the
synthetic cases in `scripts/verify-rls.mjs`. It does not prove production Auth email
delivery, the intended account, a real birthday setup, Cloudflare Pages, backups, or
provider inference. Those remain separate gates below.

## 4. Birthday release authorization test using synthetic content

Perform this section only in the disposable project with User A and User B. Never use
the intended recipient, a real birthday, a real letter, a real photo, or real personal
content. Use the literal synthetic title/body below or equivalent non-personal text.

### 4.1 Provision a future release through a trusted disposable-only SQL session

This is an owner/service-role dashboard SQL Editor operation. It is not an application
operation and must never be run by the recipient. Replace only `<USER_A_UUID>` with
the disposable User A Auth UUID in the private SQL editor; do not save an edited copy:

```sql
begin;

insert into public.birthday_settings (user_id, reveal_at, timezone)
values (
  '<USER_A_UUID>'::uuid,
  now() + interval '10 minutes',
  'UTC'
)
on conflict (user_id) do update
set reveal_at = excluded.reveal_at,
    timezone = excluded.timezone;

insert into public.letters (user_id, title, body, author, subtitle)
values (
  '<USER_A_UUID>'::uuid,
  'Synthetic birthday test',
  'Synthetic body; no personal content.',
  'Test author',
  'Disposable verification only'
);

commit;
```

Use a fresh disposable project or remove only the synthetic fixture before repeating
this block; the `letters` table intentionally allows more than one letter for an
owner. The SQL Editor's elevated authority must not be used as evidence of RLS.

### 4.2 Test before the release instant as User A and User B

Use the hosted app with the disposable project's browser-safe environment, or an
equivalent Supabase client authenticated as each test user. The app's exact local
environment names are:

```text
VITE_SUPABASE_URL=https://<DISPOSABLE_PROJECT_REF>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<disposable-key>
```

Before `reveal_at`, verify all of the following through the authenticated client (not
the SQL Editor):

- User A's `get_birthday_release_state` RPC returns `configured: true` and
  `released: false`.
- User A's `letters` select returns no rows; the synthetic body is not visible.
- User A cannot insert a synthetic `memories` row; the insert must return an RLS or
  permission error.
- User B's release-state RPC returns the unconfigured/locked state for User B, and a
  User B `letters` select returns no rows.
- Changing the browser clock or editing the countdown does not reveal content.

For a repeatable client-side check, the following is the behavior to assert in a
private test shell; it uses no service-role credential and must not print token values:

```text
authenticated User A -> rpc('get_birthday_release_state')
  expected before release: configured=true, released=false
authenticated User A -> from('letters').select('id,title,body')
  expected before release: zero rows
authenticated User A -> from('memories').insert(synthetic row)
  expected before release: error
authenticated User B -> from('letters').select('id,title,body')
  expected before release: zero rows
```

The repository's embedded `tests/security/birthday-release.mjs` and
`tests/unit/birthday-lifecycle.test.tsx` cover the same timestamp boundary in local
test doubles/PGlite, but they are not a substitute for this hosted client check.

### 4.3 Move the canonical server timestamp and test after release

After the before-release results are recorded, use the trusted disposable SQL Editor
again to move only User A's synthetic release instant into the past:

```sql
update public.birthday_settings
set reveal_at = now() - interval '1 second'
where user_id = '<USER_A_UUID>'::uuid;
```

Re-run the same authenticated client checks. The pass criteria are:

- User A's RPC returns `configured: true` and `released: true`.
- User A can now read exactly the synthetic letter and can create/read/delete a
  synthetic memory.
- User B still cannot read User A's letter or memory and cannot use User A's UUID to
  bypass RLS.
- User A still cannot update the authoritative `birthday_settings.reveal_at` or the
  prepared letter through the browser; those grants are revoked by
  `20261011000005_private_birthday.sql`.
- The result changes because PostgreSQL `now()` is past the trusted `reveal_at`, not
  because the browser clock changed.

The separate hosted Storage test in section 3 covers an owned private object. For the
birthday-specific release gate, additionally create only a generated tiny PNG through
the `/app/birthday` UI after release, confirm User A receives a short-lived signed URL,
confirm User B cannot download or sign that path, then delete the synthetic memory and
object. Do not upload a real image. Before release, a `purpose='personal'` media row
and its object must be denied; after release, the managed media row, UUID-prefixed
path, private bucket, and signed URL must all be present for User A only.

If any pre-release content is visible, any post-release User B access succeeds, or any
recipient write changes the trusted settings/letter, stop the launch and do not proceed
to production birthday setup.

## 5. Production Supabase account, Auth redirects, and frontend configuration

Perform this section only after the disposable project passes. Every production value
is selected by the owner and remains outside this repository.

### 5.1 Production account and Auth controls

1. In the reviewed production Supabase project, disable public/new-user registration
   and confirm there is no application signup route enabled.
2. Provision exactly the intended account through the approved Supabase Auth dashboard
   or trusted administrative process. Confirm the email according to the owner's
   policy and deliver its password out-of-band. Do not record the email, UUID, or
   password here.
3. After the migrations are applied, sign in once and verify that the
   `on_auth_user_created` trigger has created that account's empty `profiles` and
   `user_preferences` rows. Verify through the application or a reviewed owner-only
   process; do not use a service-role key in the frontend.
4. Configure the approved production email sender/SMTP arrangement and perform a
   password recovery test using a controlled account. The hosted default sender is
   not a production availability guarantee.

### 5.2 Exact Supabase Auth URL values

For the snippets in this section, `<PRODUCTION_FRONTEND_ORIGIN>` means the final
Cloudflare Pages hostname only (without `https://` and without a trailing slash),
selected and approved by the owner. In Supabase Authentication URL settings:

- Set **Site URL** to:

  ```text
  https://<PRODUCTION_FRONTEND_ORIGIN>
  ```

- Add this exact **Redirect URL**:

  ```text
  https://<PRODUCTION_FRONTEND_ORIGIN>/auth/callback
  ```

- During local testing, add this exact local callback only if local recovery is
  needed:

  ```text
  http://localhost:5173/auth/callback
  ```

- Add any reviewed Pages preview callback as its exact HTTPS origin plus
  `/auth/callback`; do not add a broad wildcard unless the owner explicitly accepts
  that security boundary.

The repository's `requestReset` implementation sends
`${window.location.origin}/auth/callback`, and `/auth/callback` performs the one-time
PKCE exchange before the update-password route. Therefore the callback path above is
the exact redirect path required by this frontend. A redirect to `/auth/update-password`
is not a replacement for `/auth/callback`.

Verify the recovery flow from the exact origin: request reset, follow the email link,
confirm the callback exchange succeeds once, set a new password, and confirm a second
use of the one-time code is rejected safely. Verify signed-out `/app/*` navigation
redirects to `/login` and that a non-provisioned account cannot enter the app.

### 5.3 Exact frontend environment variable names

Set only these browser-safe variables in the local `.env.local` or Cloudflare Pages
environment:

```text
VITE_SUPABASE_URL=https://<PRODUCTION_PROJECT_REF>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<production-key>
```

The names are case-sensitive and are the only names read by
`src/lib/supabase/client.ts`. The key must be a publishable key with the `sb_publishable_`
prefix; do not substitute a legacy `anon` JWT if the frontend rejects it. Never set
`SUPABASE_SERVICE_ROLE_KEY`, a database password, `SUPABASE_ANON_KEY`, an AI key, or
any other server secret as a `VITE_` variable or Pages variable.

After changing `.env.local`, restart Vite. Confirm the unconfigured-state message is
gone only when both values are valid, then sign in with the disposable account in
staging or the intended account in production. Do not use production values in a
staging build.

### 5.4 Trusted birthday production setup

Birthday setup is intentionally separate from migrations and Auth. After the owner
has independently approved the intended account UUID, canonical UTC instant, IANA
timezone, and plain-text content, copy the template
`supabase/birthday-setup.example.sql` into a private SQL Editor buffer, replace its
null/empty placeholders, and run it once as a project-owner/service-role operation.
Do not edit the tracked template and do not commit or log the filled SQL. Verify the
timestamp and timezone twice before execution, then repeat the before/after release
authorization checks in a separate disposable rehearsal; do not use the real letter
or photos for that rehearsal.

## 6. Database export and disposable restore rehearsal

The repository has no backup script and no backup has been created here. First confirm
the active Supabase plan's backup/PITR/export features, retention, region, restore
permissions, encrypted destination, and Storage-object recovery procedure in the
dashboard. An SQL database export does **not** by itself export managed `auth`,
`storage`, or Storage object bytes: the Supabase CLI intentionally excludes managed
schemas from its default dump. Treat database rows, Auth users, and Storage objects as
separate recovery evidence.

### 6.1 Export synthetic disposable data

Use a disposable source project containing only synthetic test rows. Never run a data
export of production private content to a developer laptop or repository unless the
owner has approved an access-controlled encrypted destination. From the repository
root, link the source project and write the export outside the repository:

```bash
export BACKUP_DIR="$(mktemp -d /tmp/medora-db-export.XXXXXX)"
supabase link --project-ref <SOURCE_DISPOSABLE_PROJECT_REF>
supabase db dump --linked --schema public --file "$BACKUP_DIR/public-schema.sql"
supabase db dump --linked --schema public --data-only --file "$BACKUP_DIR/public-data.sql"
test -s "$BACKUP_DIR/public-schema.sql"
test -s "$BACKUP_DIR/public-data.sql"
sha256sum "$BACKUP_DIR/public-schema.sql" "$BACKUP_DIR/public-data.sql"
```

The default dump excludes data; `--data-only` is intentional. Keep the two files in
the access-controlled temporary directory, record only their hashes and sizes, and
remove the directory after the rehearsal. Do not add `--schema auth,storage` to a
hosted-project export unless the provider's current restore procedure explicitly
requires it and the owner has approved handling synthetic Auth/Storage records.
Do not export production passwords, Auth records, service roles, or private birthday
content as part of this rehearsal.

### 6.2 Prepare a separate disposable restore target

Create and identify a second empty project as `<RESTORE_DISPOSABLE_PROJECT_REF>`;
never reuse the source or production project. Before any write, link the target and
preview the repository migrations:

```bash
supabase link --project-ref <RESTORE_DISPOSABLE_PROJECT_REF>
supabase db push --dry-run
```

After manual approval, initialize the target schema with the exact repository
migrations:

```bash
supabase db push
supabase migration list --linked
```

Before replaying the dump, review the SQL and the target's managed-schema policy. The
Supabase CLI documentation notes that a new target's default privileges can grant more
than the source dump intended. If the reviewed restore method uses the public schema
dump below, run this target-only SQL before the schema/data import:

```sql
alter default privileges in schema public
  revoke all on tables from anon, authenticated;
```

Do not run that statement in production as an unreviewed change. It is a restore-target
precondition only; the repository migrations then establish the explicit grants and
RLS policies.

### 6.3 Restore and verify

Obtain the target database connection string from the approved Supabase dashboard
connection dialog and hold it in a shell-only secret variable. Do not put the password
in this runbook or print the URL. For a target that the owner has approved for a
public-schema SQL restore:

```bash
export RESTORE_DB_URL='<target-connection-string-held-out-of-band>'
psql "$RESTORE_DB_URL" \
  --set=ON_ERROR_STOP=1 \
  --single-transaction \
  --file="$BACKUP_DIR/public-data.sql"
```

Do not replay `public-schema.sql` over the target after `supabase db push` unless the
owner has explicitly chosen a dump-first restore procedure; doing both can create
duplicate objects or privilege drift. The safer MEDORA rehearsal is migration-first,
then synthetic data-only restore. If the source contains rows whose foreign keys
reference source Auth UUIDs, provision equivalent synthetic users in the restore
target and use the provider-approved UUID mapping procedure before importing rows.
Do not hand-edit a production export to guess identity mappings.

Verify the restore without exposing private content:

- the target migration list contains all eight repository timestamps;
- synthetic profile/preference and application-row counts match the approved source
  counts after any documented disposable-user UUID mapping;
- owner separation and anonymous denial pass again with
  `npm run test:security:required` pointed at the restore target;
- the `private-media` bucket is still non-public and the bucket policies are present;
- birthday rows remain locked before their synthetic release instant and release only
  after the target database timestamp crosses it;
- the source's synthetic Storage object is not claimed to be restored merely because
  `storage.objects` metadata exists.

For Storage recovery, follow the owner's approved object export/re-upload or provider
backup/restore process using only the synthetic PNG. Confirm User A can obtain a
short-lived signed URL after restoration and User B/anonymous clients cannot. If the
provider cannot restore managed Auth and Storage objects with documented evidence,
backup/recovery is a launch blocker; do not claim the SQL dump alone is a complete
MEDORA backup.

When the rehearsal is complete, unset the connection variable and remove the temporary
export after confirming the encrypted release record contains no SQL or private rows:

```bash
unset RESTORE_DB_URL BACKUP_DIR
```

**DESTRUCTIVE:** Never use `supabase db reset --linked`, a restore SQL file, or a
`psql` connection string against production for this rehearsal. The target must remain
disposable and separately identified at every step.

## 7. Cloudflare Pages deployment of the existing React/Vite app

No Cloudflare project or deployment was created from this workspace. Deployment
requires the owner to review the Cloudflare account, billing, repository access,
branch protection, and final HTTPS origin first.

### 7.1 Verify the exact repository build locally

From the repository root, use the existing lockfile and package scripts:

```bash
npm ci
npm run typecheck
npm run lint
npm test -- --run
npm run test:db
npm run format:check
npm run build
test -f dist/index.html
test -f dist/_redirects
test -f dist/_headers
```

The build command is exactly `npm run build` from `package.json`; its output directory
is exactly `dist`. The CI matrix also uses Node 24 and `npm ci`. Do not add a deploy
script, change the output directory, or replace the build with a framework starter
command. `npm run preview` can be used to inspect the generated SPA locally, but it is
not a production deployment:

```bash
npm run preview
```

### 7.2 Configure the Pages project

In Cloudflare Pages, connect the reviewed private Git repository and the owner-approved
deployment branch. Use these settings:

| Pages setting          | Value                                      |
| ---------------------- | ------------------------------------------ |
| Framework preset       | Vite, or equivalent manual configuration   |
| Root directory         | Repository root                            |
| Build command          | `npm run build`                            |
| Build output directory | `dist`                                     |
| Node.js version        | `24`                                       |
| Install source         | `package-lock.json` with `npm ci` behavior |

Set only the following **production** Pages variables, using the production Supabase
project values:

```text
VITE_SUPABASE_URL=https://<PRODUCTION_PROJECT_REF>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<production-key>
```

If Pages preview deployments are enabled, set their variables separately to the
reviewed disposable/staging Supabase project. Never point a preview build at
production private content. Do not set service-role keys, database passwords,
`SUPABASE_SERVICE_ROLE_KEY`, AI provider keys, or any non-`VITE_` server secret in
Pages. Cloudflare Pages variables are build-time/browser-visible for this Vite app.

The existing `public/_redirects` must be present in the deployed artifact so direct
React Router URLs fall back to `index.html`. The existing `public/_headers` must be
present so the security headers and Supabase origin restrictions are served. Verify
the Cloudflare build log shows the actual `npm run build` command and a successful
`dist` upload; do not treat a dashboard green state without the correct origin and
variables as a launch pass.

### 7.3 Post-deployment verification

After the owner manually approves the first Pages deployment, record the actual HTTPS
origin as `<PRODUCTION_FRONTEND_ORIGIN>` and update the Supabase Site URL/redirect
allow-list in section 5.2 if the final origin differs from the reviewed value. Then
verify in a private browser window:

1. `https://<PRODUCTION_FRONTEND_ORIGIN>/login` loads over HTTPS.
2. A signed-out visit to `/app` redirects to `/login`.
3. Direct navigation to a nested route survives a refresh because `_redirects` is
   active.
4. The HTML response includes the headers from `_headers`; inspect with browser tools
   or a non-secret command such as:

   ```bash
   curl -sSI https://<PRODUCTION_FRONTEND_ORIGIN>/login
   ```

5. The browser shows no configuration error, and the network requests use only the
   production Supabase URL.
6. Sign in only with the approved disposable account in staging or intended account
   in production; verify protected study routes, password recovery, birthday locked
   state, and the hosted RLS/Storage gate.

Do not use `npx wrangler pages deploy dist`: Wrangler is not a repository dependency
or package script, and an unreviewed ad-hoc CLI deployment would bypass the configured
Pages build and approval path.

## 8. Final go/no-go checklist

The release is **GO** only when every required item below has affirmative evidence.
Any `pending`, `skipped`, `not tested`, unknown project target, or missing manual
approval is **NO-GO**.

### Repository and local quality

- [ ] `npm ci` completed with the committed lockfile.
- [ ] `npm run typecheck` passed.
- [ ] `npm run lint` passed.
- [ ] `npm test -- --run` passed.
- [ ] `npm run test:db` passed; its PGlite result is not being represented as a
      hosted-provider result.
- [ ] `npm run format:check` passed.
- [ ] `npm run build` passed and `dist/index.html`, `dist/_redirects`, and
      `dist/_headers` exist.
- [ ] `npm audit --audit-level=high` was run and its actual result was reviewed.

### Supabase migrations and staging authorization

- [ ] The staging/disposable project was created and identified by a reviewed
      reference ID; it is not production.
- [ ] Public registration is disabled in staging and production.
- [ ] `supabase db push --dry-run` was reviewed before every remote push.
- [ ] All eight migration timestamps are applied in order in staging, and the
      production dry-run is still pending owner approval or has been approved.
- [ ] `private-media` is non-public with the expected bucket and policies.
- [ ] `npm run test:security:required` passed with two disposable, verified users;
      it did not skip and its synthetic cleanup was confirmed.
- [ ] User A's private object worked only through an authorized short-lived signed
      URL; User B and anonymous access failed.

### Birthday authorization

- [ ] Disposable before-release test showed `configured=true, released=false`, no
      letter rows, and denied memory/personal-media access.
- [ ] Disposable after-release test showed release only after PostgreSQL's canonical
      timestamp, allowed User A's synthetic content, and denied User B.
- [ ] The recipient could not write `birthday_settings.reveal_at` or the prepared
      letter through the browser.
- [ ] Production birthday account UUID, canonical instant, IANA timezone, and content
      were independently reviewed before any trusted setup SQL was run.
- [ ] No real personal content was used in the disposable rehearsal.

### Production Auth and Pages

- [ ] The intended account was provisioned out-of-band and its profile/preferences
      trigger was verified.
- [ ] Production Site URL is the exact final HTTPS origin.
- [ ] Production redirect allow-list contains the exact
      `https://<PRODUCTION_FRONTEND_ORIGIN>/auth/callback` URL, plus only explicitly
      approved local/preview callbacks.
- [ ] Password recovery and one-time PKCE callback were tested from the final HTTPS
      origin, with approved email delivery.
- [ ] Cloudflare Pages uses the repository root, Node 24, `npm run build`, and `dist`.
- [ ] Pages production variables are exactly `VITE_SUPABASE_URL` and
      `VITE_SUPABASE_PUBLISHABLE_KEY`, with no server secrets.
- [ ] `_redirects`, security headers, protected-route behavior, and the final HTTPS
      origin were manually verified.

### Backup and recovery

- [ ] The owner confirmed the active Supabase backup/PITR/export plan, retention,
      region, restore permissions, encrypted destination, and Storage recovery path.
- [ ] A synthetic disposable database export was created with `supabase db dump` and
      its files were kept outside Git.
- [ ] The export was restored into a separately identified disposable target after a
      migration preview, with documented Auth UUID mapping where required.
- [ ] Post-restore row counts, RLS, birthday release gating, and Storage signed URL
      behavior passed.
- [ ] Managed Auth and Storage object recovery has provider-supported evidence; a SQL
      dump alone is not being called a complete backup.

### Explicit stop conditions

Stop and remain **NO-GO** if any of the following occurs:

- a command is pointed at an unreviewed project or a production project by mistake;
- a migration preview is missing, unexpected, or requires migration-history repair;
- a security test skips, uses a service-role key, or cannot confirm cleanup;
- a pre-release birthday query exposes content, or User B can access User A data;
- production redirects, SMTP, final HTTPS origin, or exact publishable variables are
  not verified;
- a backup/restore rehearsal omits Auth identity mapping or Storage object recovery;
- a required dashboard approval or credential is unavailable; or
- any operator proposes recording a secret or real personal content in this repository.
