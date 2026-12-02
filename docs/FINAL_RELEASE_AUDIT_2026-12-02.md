# MEDORA — Release Audit (2026-12-02)

## Release status

**Cloudflare Pages deployment successful; the release remains functionally limited by the documented external and product blockers.** GitHub `main` commit `c3bac35af6ea04827386216146387bf110599d1b` is deployed as Pages deployment `d7702f51-3ea2-45e2-9595-212c7fde4e98`; queue, initialize, clone, build and deploy stages all succeeded. The live custom Pages domain serves the new bundle. Cloudflare production currently points to Supabase project `fqmngvqhakllosngfbkc`, whose Supabase project name is `medora-staging`; confirm this is the intended live data project before any environment migration. The existing database was not changed and `medora-tutor` remains version 16.

This is an extension of the existing MEDORA repository, not a replacement application.

## Preserved data and infrastructure

- Kept the existing React + Vite application and Supabase project.
- Kept the existing authentication/session implementation, Notes and Projects data model, Storage buckets, and existing user data.
- Did not reset Supabase, delete users, delete notes/projects/files, replace authentication, or weaken RLS.
- No new database migrations were applied in this release pass. The hosted project reports 13 existing migrations.
- No production user data was overwritten with fixtures.

## Implemented and upgraded

- Six-year supplementary General Medicine learning pathway with a navigable year/subject/topic structure.
- Official ChuvSU 2025 General Medicine plan catalogue: 90 subject titles and 79 direct RPD links, verified by `npm run curriculum:check` against the official plan URL.
- PDF reader and EPUB reader with text extraction and search; EPUB whitespace tokenisation was corrected and covered by tests. An EPUB chapter can be handed to the AI Tutor through router state, keeping private chapter text out of the URL.
- Visual reference library for histology, pathology, physiology and microbiology. It embeds the source providers rather than copying copyrighted slide collections.
- Native interactive adult 3D anatomy atlas: 2,827 named structures across seven selectable systems.
- 136 source-linked muscle reference cards with origin, insertion, action, innervation and blood supply. Cards are marked source-published and not independently clinically verified by MEDORA.
- Adult female reference atlas is available as an external embedded reference. It has different and incomplete structure coverage from the native atlas.
- Nine OSCE/clinical-skills practice stations and five medical calculators.
- PWA manifest and service worker. The app shell and previously fetched public learning assets can be used offline.
- Current ChuvSU 2026-entry General Medicine programme, 2026/2027 Anatomy schedules and department-approved Anatomy exam-question references are now linked from the six-year pathway.
- Paediatric anatomy research reference added: IT’IS THALIA (10-month infant computational model, 442 structures). This is not a redistributable browser-ready GLB atlas; the access/licence process remains a blocker.
- MEDORA Tutor prompt updated to identify the ChuvSU context, distinguish supplementary learning from the official syllabus, and avoid fabricated curriculum claims. Supabase Edge Function `medora-tutor` is active at version 16 with JWT verification enabled.

## Six-year pathway coverage

The following is a **supplementary study sequence**, not an official ChuvSU year/semester assignment:

| Year      | Focus                               | Subject outlines | Topic outlines |
| --------- | ----------------------------------- | ---------------: | -------------: |
| 1         | Medical foundations                 |                8 |              7 |
| 2         | Integrated preclinical science      |               10 |              7 |
| 3         | Transition to clinical medicine     |                8 |              6 |
| 4         | Core clinical disciplines           |               10 |              7 |
| 5         | Advanced clinical medicine          |               10 |              7 |
| 6         | Clinical integration and graduation |                8 |              6 |
| **Total** |                                     |           **54** |         **40** |

The 90-subject official catalogue is separate from this supplementary pathway. Direct RPD links are available for 79 catalogue entries. The official programme page and linked documents must still be checked against the student's current cohort and semester schedule. The pathway is not a claim that every year has a complete, faculty-verified set of notes, lectures, practical manuals and examinations.

## 3D browser verification

Executed `scripts/__qa-anatomy-smoke.mjs` in Microsoft Edge with WebGL2 enabled:

- Desktop viewport: 1440 × 900; canvas 915 × 558; WebGL 2.0.
- Mobile viewport: 390 × 844; canvas 388 × 418; WebGL 2.0.
- Verified structure search/selection, source-linked muscle O/I/A card, isolate, show-all and reset interactions.
- Checked horizontal overflow: `scrollWidth` matched viewport width on both sizes.
- Female reference iframe was present at `https://atlas.taim.best`; the cross-origin provider's internal anatomy rendering was not independently audited.
- Browser errors: 0. Failed requests: 0.

Screenshots were captured locally at `D:\Temp\medora-anatomy-desktop.png` and `D:\Temp\medora-anatomy-mobile.png`.

## PWA offline verification

Executed `scripts/__qa-pwa-smoke.mjs` against the production preview:

- Service worker installed and controlled the app after the expected first-load/reload cycle.
- Manifest was discoverable.
- Login/app shell remained available offline after its assets had been cached.
- The previously fetched public anatomy catalogue was served from cache with the same record count.

**Offline limitation:** this verifies the app shell and public assets, not offline editing/synchronisation of private Notes, Projects, uploads, AI Tutor requests or other user-specific data.

## Automated verification

| Check                            | Result                                             |
| -------------------------------- | -------------------------------------------------- |
| `npm run typecheck`              | PASS                                               |
| `npm run lint`                   | PASS                                               |
| `npm test -- --reporter=dot`     | PASS — 28 files, 133 tests                         |
| `npm run curriculum:check`       | PASS — 90 official subjects, 79 RPD links          |
| `npm run test:db`                | PASS — 4 security/database tests                   |
| `npm run build`                  | PASS                                               |
| `git diff --check`               | PASS after trailing-whitespace correction          |
| Desktop/mobile WebGL2 smoke test | PASS — 0 browser errors, 0 failed requests         |
| PWA offline smoke test           | PASS for cached shell and public anatomy catalogue |

The production build emits chunk-size warnings for the Notes, main application and Anatomy chunks. The reported gzip sizes are approximately 191 KB, 192 KB and 168 KB respectively; the anatomy and notes routes are lazy-loaded. These are warnings, not build failures.

## Database and security review

- Hosted Supabase reports 13 migrations; no new migration was required for this release pass.
- Local database/security suite passed all four tests, including private-table RLS, grants, owner isolation and immutable ownership checks.
- Current Supabase Issues report: leaked-password protection disabled (warning); 7 unindexed foreign keys and 14 unused-index notices (informational).
- `tutor_requests` and `tutor_usage_daily` have RLS enabled without client-facing policies; they are intended to remain service-role-only. Do not add broad client policies to silence the warning.
- The local database tests are not a substitute for a live two-account RLS test against real hosted user sessions.

## Blocked or incomplete requirements

1. **Native paediatric 3D anatomy:** THALIA is a credible infant computational research model, but its access/licence process is required and its files are not a ready-to-embed browser GLB anatomy atlas. No paediatric model has been redistributed or fabricated. A licensed, anatomically validated mesh export or explicit permission from the model owner is still required.
2. **Female 3D anatomy:** currently an external reference atlas with different/incomplete coverage, not a native model equivalent to the adult atlas.
3. **Official year/semester mapping:** the official catalogue and RPD links are present, but exact cohort-specific semester placement still needs the current university timetable/RPD verification.
4. **Six-year verified content:** the supplementary pathway is navigable, but the application does not yet contain a complete faculty-verified set of detailed notes, short notes, lectures, practical manuals and exam banks for every topic across all six years.
5. **Full offline workspace:** private Notes/Projects records and uploads are not cached for offline editing/synchronisation. AI Tutor requires a network-backed Groq/OpenRouter provider; no on-device inference model is bundled. Only the app shell and cached public assets are verified offline. A true offline release needs a user-scoped IndexedDB cache/outbox, conflict-safe sync and either an installed local model or an explicitly queued-online tutor mode.
6. **Authenticated production anatomy test:** production login, manifest, service worker, offline shell and public anatomy catalogue were checked. All seven GLB model files return HTTP 200 with valid glTF headers and WebGL2 support is present on desktop/mobile. The local production-preview 3D smoke test covers selection, muscle O/I/A, isolation and reset. The hosted Supabase project currently has one auth user; a read-only authenticated-role SQL simulation can see 91 subjects, 100 private notes and 457 note folders, while project tables are empty. This is not a real browser JWT/session test. A signed-in production anatomy test still requires the account owner to sign in through the live UI.
7. **Supabase security setting:** leaked-password protection remains disabled and needs an administrator change in the Supabase dashboard.

## Database migrations and deployment

- New migrations: **none**.
- Destructive database operations: **none**.
- Supabase Edge Function: `medora-tutor` **version 16 ACTIVE**, `verify_jwt=true`.
- Cloudflare Pages: **production deployment successful**; `https://medora-bt3.pages.dev` verified in Microsoft Edge.

## Final assessment

The learning workspace, readers, visual library, clinical practice, calculators, adult anatomy atlas, muscle reference cards and PWA shell are deployed. Current ChuvSU source references and the THALIA paediatric research reference have been added. MEDORA is not yet a complete native paediatric atlas, a faculty-verified six-year content library, a fully offline private workspace or a signed-in production-verified anatomy application. Those labels must remain blocked until the specific licensing, faculty review, offline sync/local inference and real account-session requirements above are satisfied.
