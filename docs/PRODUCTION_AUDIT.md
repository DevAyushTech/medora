# MEDORA production audit

**Audit date:** 2026-10-28  
**Scope:** repository implementation, migrations, Edge Function code, tests, CI,
and deployment configuration. No hosted Supabase, Cloudflare Pages, or live AI
provider credentials were available.

## Executive summary

MEDORA is a React/Vite SPA backed by Supabase Auth, Postgres/RLS, private
Storage, and an optional authenticated `medora-tutor` Edge Function. The
repository contains real persistence and server-side authorization rather than
mock application data. Local verification passed after installing the locked
dependencies:

| Check                         | Result                             |
| ----------------------------- | ---------------------------------- |
| TypeScript                    | Passed                             |
| ESLint                        | Passed                             |
| Vitest unit/contract suite    | Passed: 20 files, 100 tests        |
| Embedded PostgreSQL/RLS suite | Passed: 3 files                    |
| Production build              | Passed                             |
| Production dependency audit   | Passed with `npm audit --omit=dev` |

The only actionable dependency finding was Zod in the reported vulnerable
`4.6.5` range. The dependency and lockfile now require `^4.6.6` and resolve to
4.6.7.

## Architecture and implementation status

| Area             | Finding                                                                                                                                                                   | Severity |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Frontend         | React 19/Vite SPA with typed data-access modules, reusable UI components, and route-level lazy loading.                                                                   | —        |
| Routing          | React Router protected `/app/*` routes, PKCE callback/recovery routes, explicit 404, and a deliberate non-loading notes placeholder.                                      | —        |
| Authentication   | Session restoration uses tab-scoped `sessionStorage`, revalidates with `auth.getUser()`, and requires an owned profile before rendering private routes.                   | —        |
| Database         | Timestamped additive migrations define ownership-safe composite foreign keys, indexes, constraints, RPCs, and immutable quiz/review state.                                | —        |
| RLS              | Application tables and private media policies bind access to `auth.uid()`; local tests cover owner, second-user, anonymous, and forged-ownership cases.                   | —        |
| Storage          | `private-media` is non-public and uses owner UUID paths, managed media rows, file restrictions, and birthday release gating.                                              | —        |
| Edge Function    | Tutor requests validate Auth server-side, fetch context through the user-scoped client, reserve quota atomically, bound provider attempts, and finalize usage once.       | —        |
| AI providers     | Groq primary/OpenRouter fallback is server-configured, bounded to one fallback attempt, and never exposes provider secrets to the browser.                                | —        |
| Study data       | Subjects, topics, tasks, flashcards, spaced repetition, quizzes, attempts, birthday content, and preferences are persisted through Supabase.                              | —        |
| Error handling   | User-facing errors are fixed, non-sensitive messages; provider diagnostics and full prompts are not returned or logged.                                                   | —        |
| Accessibility/UI | Shared semantic controls, focusable dialogs, responsive layout rules, reduced-motion support, loading/error/empty states, and keyboard-oriented interactions are present. | —        |
| Testing/CI       | CI runs typecheck, lint, Vitest, embedded database authorization tests, formatting, dependency audit, and build.                                                          | —        |
| Deployment       | Cloudflare Pages build/output, SPA redirects, security headers, Supabase migration, Auth, Edge Function, and backup procedures are documented.                            | —        |

## Prioritized findings

### P0 — none found in repository review

No frontend service-role key, disabled RLS, unauthenticated tutor proxy,
cross-user ownership bypass, or fabricated production data was found.

### P1 — external release gates

1. **Hosted authorization and Storage behavior remain unverified.** Local PGlite
   tests pass, but they do not emulate hosted Supabase Auth, PostgREST, Storage,
   signed URLs, or email delivery. Run
   `npm run test:security:required` against a disposable two-user project.
2. **Live Edge Function/provider behavior remains unverified.** Provider secrets,
   tutor access, deployment, timeout behavior, and fallback require a controlled
   disposable-project test before enabling the feature.
3. **Backup and restore remain unverified.** Confirm Supabase backup/PITR,
   encrypted export ownership, and a disposable restore rehearsal before launch.

### P2 — product scope and operational improvements

1. `/app/notes` is intentionally a non-loading placeholder. The underlying table
   and RLS exist, but notes CRUD is not a released feature.
2. No browser E2E suite is present. Add a controlled Playwright suite for login,
   protected navigation, workspace CRUD, quiz submission, and birthday release
   only when disposable credentials and a test project are available.
3. The build reports a warning for the shared entry chunk being over 500 kB.
   Feature routes are already lazy-loaded; measure the production bundle before
   introducing further splitting or dependency changes.

### P3 — optional polish

Review monitoring integration, release dashboards, and formal restore runbooks
after the external deployment gates are complete. No fake health endpoint or
unsupported compliance claim should be added.

## Required release evidence

Before production deployment, complete the launch stop conditions in
[`DEPLOYMENT.md`](../DEPLOYMENT.md), including disposable hosted RLS/Storage
tests, exact Auth redirects, trusted birthday setup, backup/restore rehearsal,
and controlled live tutor testing if AI is enabled. This audit intentionally
does not claim those external checks passed.
