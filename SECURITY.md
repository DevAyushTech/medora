# MEDORA Security Review — 1 December 2026

## Implemented controls

- Supabase Auth is the only authentication system.
- There is no public registration, guest account, admin route, or hidden login.
- The browser accepts only the public `sb_publishable_` key format.
- Service-role keys and database credentials are not referenced by frontend code.
- Auth sessions use tab-scoped `sessionStorage`, never `localStorage`.
- Authenticated routes wait for session restoration and provider revalidation.
- The provider verifies an owned profile before exposing application routes.
- Login and reset errors use generic messages to limit account enumeration.
- Password recovery uses a PKCE one-time code exchange.
- Form input is validated with Zod and server-side RLS remains authoritative.
- Every application table has RLS and explicit owner policies.
- Composite foreign keys prevent cross-owner relationships.
- Private notes and note folders are owner-scoped; legacy unfiled notes are assigned to
  General Notes without changing note content.
- Projects, project folders, project documents, and workspace file metadata are
  owner-scoped. Composite foreign keys prevent cross-project and cross-account links.
- The project folder/template trigger is SECURITY INVOKER, and its function execution
  is revoked from public roles; authenticated project creation is covered by PGlite.
- Atomic invoker RPCs keep topic reordering and profile/preferences writes scoped to
  the authenticated owner.
- Flashcard reviews use owner-checked, version-checked, idempotent transactions.
- Active quiz question reads omit correct-answer fields, and attempt snapshots are
  held behind owner-checked RPCs until submission.
- Quiz scoring and answer snapshots are computed/stored in a server-side PostgreSQL
  transaction; the browser does not submit a score as authoritative data.
- Privileged quiz and flashcard RPC implementations live in the non-exposed
  `medora_private` schema. Public client-facing RPC wrappers are `SECURITY INVOKER`
  with an empty search path; authenticated callers retain the same API contracts.
- The retired Birthday Space release-state RPC is revoked from public, anon, and
  authenticated roles; historical birthday tables and release policies remain intact.
- Historical birthday release metadata remains readable only by its authenticated
  owner, while the release decision is computed by PostgreSQL from a trusted timestamp.
- Recipient writes to legacy birthday settings and prepared letters remain revoked;
  release-gated policies protect old letter rows, memories, media metadata, and Storage
  objects. Birthday Space has no current application route or client feature.
- Workspace files use generated owner-prefixed paths, matching owner-scoped metadata,
  a private Storage bucket, MIME/extension allowlists, a 50 MiB size ceiling, and
  short-lived signed URLs. SVG, HTML, and active image types are rejected.
- Uploads above 6 MiB use TUS chunking with retry delays and visible progress. File and
  project deletion checks existing Storage objects first so retries can skip files
  already removed during a partial cleanup.
- Historical birthday media remains in the private bucket behind its legacy
  release-gated owner policies; it is not exposed in the current app.
- No real user content, private file, API key, or production credential is committed.
- Tutor requests are routed through an authenticated Edge Function; provider secrets,
  upstream URL, and model configuration are server-only.
- Tutor context is fetched with the user-scoped client, while durable quota leases and
  accounting are handled through service-role-only RPCs. No tutor conversation text is
  persisted by MEDORA.
- Tutor inputs reject identifying patient data and clinical decision requests before
  provider use, and generated questions/cards are schema-validated before display.

## Threat-model boundaries

Route protection is not a database security boundary. A malicious client can call
Supabase directly, so every table and storage object must enforce authorization in
PostgreSQL and Storage policies.

The Supabase project owner or service role can bypass RLS. MEDORA does not create an
application backdoor, but infrastructure operators retain provider-level authority.
If the requirement becomes cryptographic operator blindness for notes, client-side
encryption and recovery-key design must be implemented before private notes are used.

The static Vite architecture cannot provide an HTTP-only-cookie session boundary.
Session storage reduces persistence across browser restarts but is still accessible
to JavaScript. CSP, safe rendering, dependency review, and avoiding unsafe HTML remain
important follow-up controls.

## Verification status

`tests/security/rls-policy-contract.test.ts` verifies that the migrations contain the
expected RLS, ownership, grant, and storage policy clauses. `tests/security/table-isolation.mjs`
enumerates every application table and exercises synthetic User A, User B, and
anonymous PostgreSQL access, grants, ownership reassignment, and permitted mutations.
These are local PostgreSQL tests, not proof of hosted Supabase behavior.

`scripts/verify-rls.mjs` performs genuine two-user database and private-storage checks
when pointed at a disposable project. It was not run in this workspace because the
required environment is unavailable.

`npm run test:db` runs all `tests/security/*.mjs` migration and authorization checks
against embedded PGlite. It covers ownership, RLS, grants, review idempotency,
active-answer privacy, duplicate submission, historical snapshots, legacy birthday
release boundaries, settings immutability, notes/project ownership, automatic project
templates, cross-user file access, and private workspace Storage policies. PGlite does not emulate Supabase hosted Auth, PostgREST, signed URL, or
Storage service behavior, so the disposable-project test remains required before
release. Use `npm run test:security:required` for a release gate that fails rather than
skips when its disposable-project variables are absent.

Stage 7 tutor tests additionally cover tutor contracts, educational safety classification,
malformed artifact rejection, unavailable configuration behavior, and the quota
migration contract. The Edge Function runtime, its service-role secret configuration,
and live provider inference were not executed here because Deno, Supabase deployment
tools, disposable hosted credentials, and provider credentials are unavailable.

## Account recovery and deletion

Recovery uses Supabase's email flow and must have exact local/production redirect URLs
configured in the Auth dashboard. The hosted default email sender is not a production
availability guarantee; configure an appropriate SMTP provider later.

Account deletion must be performed through a reviewed Supabase administrative process
or a future authenticated deletion workflow. The database foreign keys cascade private
records from the profile, but Storage objects require explicit cleanup; database
cascades alone do not delete object bytes. Test full database and Storage deletion and
restoration in a disposable project before using production.

This document is an implementation review, not a compliance certification or claim of
perfect security. OWASP ASVS and the OWASP Top 10 should be revisited before release.
