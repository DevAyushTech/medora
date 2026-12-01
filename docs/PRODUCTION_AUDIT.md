# MEDORA production-readiness audit

- **Audit date:** 1 December 2026
- **Repository:** DevAyushTech/medora
- **Scope:** curriculum catalogue and provisioning, notes/files, project workspaces, private storage, RLS, CI, deployment readiness.

## Product state

### Academic catalogue and study setup

- 90 disciplines are indexed from the published Chuvash State University 2025 General Medicine plan.
- 79 catalogue entries have direct links to their official RPD pages. The remaining entries link to the official programme plan because that public page does not expose a direct RPD link for them.
- 10 first-year foundation subjects and 131 topic nodes are preloaded.
- 20 starter flashcards, 10 subject quizzes, and 30 explained MCQs are preloaded.
- A weekday study roadmap is created from the first-year topic sequence.
- The tutor uses English by default and the first-year General Medicine level. Russian translations are optional.
- The catalogue does not invent semester placement. The public plan is a programme discipline index, not a verified cohort-specific semester timetable.

### Notes and private file library

On the first Notes visit, MEDORA provisions a subject path for every official catalogue entry plus any existing/custom subject. Each subject path contains:

- Lecture Notes
- Practical & Lab
- Exam Revision
- Official Course Materials

The first visit also seeds:

- One official programme/RPD reference note per catalogue subject.
- One curated first-year starter study guide per mapped first-year subject.
- Existing notes without a folder are assigned to General Notes without changing their content.
- Direct RPD URLs where the published plan provides them.

Users can write/edit notes, create nested folders, and upload supported PDF, Office, image, text, MP3 audio, and archive files. The per-file size ceiling is 50 MiB. Files larger than 6 MiB use TUS chunked uploads with retry delays and progress feedback. File opening uses short-lived signed URLs; the Storage bucket remains private. Uploaded PDFs open in an in-app PDF.js reader with page navigation and browser-local full-text search over embedded text. Scanned PDFs still need OCR.

### Project workspaces

Each project has its own owner-scoped folder tree. New projects automatically receive six folders:

1. Project Brief
2. Literature Review
3. Research Notes
4. Drafts
5. References
6. Final Submission

Each folder is seeded with an editable writing template. Project documents and files are linked by owner/project/folder constraints and are not shared across projects or accounts.

### Search, medical library and 3D anatomy

- MEDORA Search can search the signed-in user's subjects, curriculum topics, first-year study guides, notes, project descriptions, project documents and uploaded file names. Global search does not index PDF/Office bodies; when a student opens a private PDF, the in-browser reader can search that document's embedded text locally without sending the query or file to an external search provider.
- The separate PubMed Research and Books & Chapters modes use NCBI E-utilities for PubMed and NCBI Bookshelf. Only the phrase entered by the student is sent to NCBI; private notes, files and project content are not included. The AI Tutor can attach a selected PubMed abstract as source [S1]; the abstract is sent to the configured tutor only when the student submits a prompt. It does not claim to have read the full article. The browser-facing E-utilities endpoints were verified to return CORS headers.
- The Medical Library includes curated OpenStax, NCBI Bookshelf, PubMed, Europe PMC, WHO and ChuvSU sources. The Visual Library embeds Histology Guide, NUS Pathweb and OpenStax Anatomy & Physiology/Microbiology chapters. These are publisher/host resources, not copied into MEDORA; access and licensing vary.
- The 3D Anatomy page contains 2,827 selectable named structures across seven model layers: skeletal, joints/ligaments, muscular, cardiovascular, lymphatic, nervous, and organs/viscera. Layers are loaded on demand. The GLB assets are below Cloudflare Pages' 25 MiB per-file limit.
- The native atlas is based on one adult male reference model. An adult female Human Atlas reference is embedded as a separate external viewer; coverage is incomplete and differs from the native model. A paediatric full-body 3D model is not yet included because a suitable dataset with verified redistribution rights and complete coverage has not been established. Model attribution and CC BY-SA 4.0 obligations for the native assets are included under public/anatomy.

### Birthday Space

Birthday Space has been removed from application routes, navigation, and client feature code. Historical database migrations, tables, and release-gated policies are retained to avoid destroying previously stored private records. No birthday data is shown in the current app.

## Security and reliability controls

- Supabase Auth remains the identity source; browser sessions use tab-scoped session storage.
- Notes, folders, projects, project documents, and file metadata are owner-scoped by RLS.
- Composite foreign keys enforce ownership and parent/project relationships.
- Storage objects use generated owner-prefixed paths, a private bucket, MIME/extension allowlists, a 50 MiB bucket limit, and short-lived signed URLs.
- Large-file uploads use TUS chunking and retry delays; UI reports progress and partial-upload failures.
- File opens create the browser tab synchronously before requesting a signed URL to avoid popup-blocker failures.
- Workspace list reads use cursor pagination instead of silently truncating at PostgREST's default 1,000-row limit.
- Project deletion removes attachment objects and metadata in bounded batches.
- Default project folders and starter documents are created by an RLS-tested database trigger.
- Starter note/task/flashcard/quiz seeding uses stable identifiers and conflict-safe writes to reduce duplicate records across tabs.
- The curriculum source watch is scheduled weekly and checks the published plan's known subject titles and direct RPD links. If a source entry disappears or the source is unavailable, it opens a review issue instead of silently inventing replacements. The local desktop's direct Node fetch timed out at 25 seconds during this audit; the first scheduled GitHub run remains pending.
- The retired Birthday Space release-state RPC has been revoked from all client roles; historical birthday tables and release policies remain intact. Six quiz/revision `SECURITY DEFINER` implementations were moved into the non-exposed `medora_private` schema behind public `SECURITY INVOKER` wrappers. Supabase Security Advisor now reports only Leaked Password Protection Disabled.

## Content limits that must remain explicit

The public ChuvSU plan exposes discipline names, curriculum blocks, and links to official RPD materials. It does not provide a complete cohort-specific semester timetable or a single downloadable set of all lecture notes. MEDORA currently contains:

- The full 90-subject programme index and per-subject folder paths.
- Official reference notes and direct RPD links where published.
- Curated first-year foundation topic paths and starter revision content.
- A native adult male 3D anatomy atlas with 2,827 selectable structures across seven systems, plus an embedded adult female Human Atlas reference. Female coverage differs and is incomplete; a paediatric full-body 3D model remains blocked.
- A curated medical and visual library (OpenStax, NCBI Bookshelf, PubMed, WHO, Histology Guide, NUS Pathweb and ChuvSU) with opt-in PubMed/Bookshelf search. The library embeds or links to publisher/host content rather than copying copyrighted textbooks.

It does **not** yet mirror every RPD PDF or provide a fully authored, internally stored A-to-Z lecture-note set for all 90 subjects and all six years. The library is not a complete offline ebook collection. Global search does not index PDF bodies, but the in-app PDF reader can search embedded text locally after a private PDF is opened; scanned pages still need OCR. The anatomy atlas is not a complete female/paediatric model or a substitute for histology/pathology atlases. The external official RPD documents remain the authoritative source for detailed course topics. The app must not claim otherwise. MEDORA now provides a six-year supplementary pathway, not a verified cohort-specific six-year teaching plan. It also includes nine general OSCE practice checklists and five educational calculators; neither is an official ChuvSU marking scheme or a patient-care decision tool. The AI Tutor can attach a selected PubMed abstract as [S1]; it does not claim to have read the full paper. The installable PWA caches the app shell and public anatomy assets only; private notes, uploads, authentication data and account content remain network-dependent and are not cached.

## Verification

The repository is pinned to Node.js 24.15.0 in .nvmrc and package.json engines. The connected desktop currently runs Node.js 24.11.0, so npm reports engine warnings; GitHub Actions uses the pinned 24.15.0 runtime. Upgrade the local runtime before using it as the production build environment.

Latest local verification on the connected desktop:

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm test -- --run` — 108 tests passed across 24 files.
- `npm run test:db` — 4 PostgreSQL/RLS suites passed.
- `npm run build` — passed; the main JavaScript chunk is 653.41 kB before gzip (190.77 kB gzipped), and the lazy-loaded anatomy viewer chunk is 658.61 kB (165.74 kB gzipped); both trigger non-blocking Vite chunk-size warnings.
- Local Vite preview smoke test — `/anatomy/structures.json`, skeletal/visceral GLB models, and the Draco WASM decoder all returned HTTP 200; the manifest reported 2,827 structures across seven systems. The actual WebGL rendering/click interaction still needs a manual browser check on desktop and mobile.
- `npm run format:check` — passed after formatting all reported files.
- `npm audit --audit-level=high` — 0 vulnerabilities.
- `git diff --check` — passed.

The production build currently emits non-blocking chunk-size warnings: the main JavaScript chunk is 653.41 kB before gzip (190.77 kB gzipped), and the lazy-loaded anatomy viewer chunk is 658.61 kB before gzip (165.74 kB gzipped). The anatomy viewer is lazy-loaded, so Three.js is not part of the initial route chunk. Further vendor splitting can be evaluated without changing runtime order.

The desktop runtime is Node.js 24.11.0, below the repository's pinned Node.js 24.15.0 requirement, so npm emitted engine warnings during local install. CI is configured to use .nvmrc. The local `curriculum:check` network fetch timed out, so the first scheduled GitHub source-watch run remains pending.

The embedded database suite verifies migrations, owner isolation, cross-user file access, project folder/template creation under an authenticated user, and transaction/RLS contracts. It does not emulate hosted Supabase Auth, PostgREST, Storage HTTP behavior, or real email delivery.

The separate `npm run test:security:required` suite must be run against a disposable hosted Supabase project before production release. It is not considered passed when its required environment variables are absent.

## Production blockers / external verification

The connected Supabase project is `medora-staging` (`fqmngvqhakllosngfbkc`, Seoul). The Notes & Projects workspace migration and follow-up RPC permission migrations have been applied to that hosted database. Schema presence, RLS on all six new workspace tables, private bucket configuration, and migration history were checked. The public Cloudflare Pages login route at `https://medora-bt3.pages.dev/login` is reachable. Per the owner, the Cloudflare Pages environment variables were already configured; their values were not read or changed. This workspace has no authenticated Wrangler session or Cloudflare deployment connector, so the latest Pages deployment commit and authenticated in-app workflows could not be verified. Before calling MEDORA production-ready:

1. Run the required two-user security suite against the hosted staging project and verify Storage uploads, TUS retries, signed URL expiry, and deletion against hosted Storage.
2. Confirm Cloudflare Pages has deployed the latest `main` commit; the existing login URL is reachable, but the deployed commit has not been independently confirmed.
3. Verify Auth redirect allowlists and password recovery email delivery.
4. Enable Leaked Password Protection in Supabase Auth settings; this is the only remaining Security Advisor warning observed after moving privileged quiz/revision implementations into the non-exposed schema.
5. Verify Edge Function secrets and authenticated tutor requests, quota limits, provider failures, and safety boundaries.
6. Confirm backup/restore and operational monitoring, and verify the student's actual intake-year curriculum and current RPD documents with the university; do not infer semester ordering from the 2025 plan.

No test suite can prove the absence of every bug. Production status should be claimed only after these external integration and release gates pass.
