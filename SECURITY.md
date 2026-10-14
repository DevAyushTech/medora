# MEDORA Security Review — Stage 8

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
- Atomic invoker RPCs keep topic reordering and profile/preferences writes scoped to
  the authenticated owner.
- Flashcard reviews use owner-checked, version-checked, idempotent transactions.
- Active quiz question reads omit correct-answer fields, and attempt snapshots are
  held behind owner-checked RPCs until submission.
- Quiz scoring and answer snapshots are computed/stored in a server-side PostgreSQL
  transaction; the browser does not submit a score as authoritative data.
- Birthday release metadata is readable only by the authenticated owner, while the
  release decision is computed by PostgreSQL from a trusted canonical timestamp.
- Recipient writes to birthday settings and prepared letters are revoked; release-gated
  policies protect letter rows, personal memories, personal media metadata, and
  personal Storage objects.
- Personal memory images use generated owner-prefixed paths, private Storage, MIME and
  size validation, and short-lived signed URLs. SVG and active image types are rejected.
- Personal media is configured in a private bucket with owner/path policies.
- Private content is not present in fixtures, migrations, or source code.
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
active-answer privacy, duplicate submission, historical snapshots, birthday release
boundaries, settings immutability, owner separation, and personal Storage policy
behavior. PGlite does not emulate Supabase hosted Auth, PostgREST, signed URL, or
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
records from the profile. Test deletion and restoration in a disposable project before
using production.

This document is an implementation review, not a compliance certification or claim of
perfect security. OWASP ASVS and the OWASP Top 10 should be revisited before release.
