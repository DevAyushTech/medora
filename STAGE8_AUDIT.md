# MEDORA Stage 8 production-readiness audit

This record verifies the repository as found in the Stage 8 review. It does not
certify a hosted deployment, Supabase project, backup, live AI provider, or birthday
release. No recipient identity, password, release timestamp, letter, photo, or
production secret is recorded here.

## Feature verification matrix

| Area                                | Status                                                               | Evidence and remaining boundary                                                                                                                                                                                                                             |
| ----------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication and protected routes | Implemented and locally tested; hosted configuration blocked         | Supabase session revalidation, provisioned-profile check, PKCE recovery flow, generic errors, and `/app/*` route protection are implemented. Hosted Auth email delivery, exact HTTPS redirects, and the intended account are not configured or tested here. |
| Study dashboard and curriculum      | Implemented and locally tested                                       | Workspace reads, client metrics, subjects, topics, ordering, statuses, and preferences are covered by unit tests and the embedded database migration test. No browser E2E test exists.                                                                      |
| Study planner                       | Implemented and locally tested                                       | Task CRUD, status, dates, timezone handling, filtering, and dashboard calculations are implemented and unit-tested. No hosted two-user or browser E2E run exists.                                                                                           |
| Flashcards and spaced repetition    | Implemented and locally tested                                       | CRUD, scheduling, idempotent review RPC, and revision insights are covered by unit/database tests. Hosted PostgREST behavior remains unverified.                                                                                                            |
| Quizzes                             | Implemented and locally tested                                       | Builder, active-answer privacy, server-side scoring, snapshots, retries, and history are covered by unit/database tests. No browser E2E or hosted RPC run exists.                                                                                           |
| Private notes                       | Not implemented in the UI                                            | The `private_notes` table and RLS exist, but `/app/notes` is an explicit non-loading placeholder. No note content is seeded or exposed.                                                                                                                     |
| Birthday release and letter         | Implemented but incompletely tested                                  | PostgreSQL computes release state from `reveal_at` and `now()`, and recipient writes are revoked. PGlite and lifecycle tests pass; trusted production setup and hosted Auth/PostgREST verification are pending.                                             |
| Birthday private media              | Implemented but incompletely tested                                  | Private bucket, owner/path/managed-row policies, release gate, MIME/size UI validation, and five-minute signed URLs exist. Hosted Storage upload, download, signed URL, and cleanup behavior is not verified.                                               |
| AI tutor boundary                   | Implemented but incompletely tested; optional external configuration | Authenticated Edge Function, server-side provider secret boundary, quota RPCs, timeout, safety checks, and output schemas exist. No provider is configured and no live Edge Function/provider inference has run.                                            |
| Deployment configuration            | Prepared, not deployed                                               | Cloudflare Pages `npm run build`/`dist`, SPA routing, and headers are present. No Pages project, Supabase project, production origin, DNS, or deployment credentials are configured.                                                                        |
| Backup and recovery                 | Blocked by external configuration                                    | The repository documents the required Supabase backup/PITR and restore rehearsal, but no backup or restore test was performed.                                                                                                                              |

## Local evidence categories

- **Unit/contract tests:** Vitest tests under `tests/unit` and the static RLS contract.
- **Database tests:** `npm run test:db` executes `tests/security/*.mjs`, including
  `tests/security/table-isolation.mjs`, against the migrations with embedded PGlite.
- **Hosted authorization tests:** `scripts/verify-rls.mjs`; they require a disposable
  Supabase project and two disposable users, and exercise table isolation, private
  Storage downloads, signed URLs, and anonymous denial. The required release variant
  fails when its protected variables are absent.
- **Browser E2E:** no browser automation suite is present in this repository.
- **Live provider:** not configured or tested.

PGlite results must not be represented as proof of hosted Supabase Auth, PostgREST,
Storage, signed URL, or email behavior.

## Launch blockers

1. Review and apply all migrations to a disposable Supabase project.
2. Run `npm run test:security:required` with two disposable users and exercise hosted
   Storage and Auth behavior.
3. Configure the intended account, public-registration setting, exact HTTPS Site URL,
   callback/recovery allow-list, and email delivery; do not put those values in Git.
4. Perform trusted birthday setup and independently review the canonical instant,
   IANA timezone, letter, and account UUID.
5. Confirm backup/PITR/export retention and complete a disposable restore rehearsal,
   including Storage object recovery.
6. If AI is enabled, configure server-only secrets, provision tutor access, review
   provider retention/terms, preserve Edge Function JWT protection, and run a
   controlled live inference/quota test.
7. Decide whether the placeholder notes route should remain out of the first release.
8. Deploy only after the approved Cloudflare Pages target and public HTTPS origin are
   known and manually verified.
